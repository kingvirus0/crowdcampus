//! CrowdCampus: student crowdfunding with on-chain milestone escrow.
//!
//! Backers fund a project into a vault owned by the Project PDA. Creators
//! submit evidence per milestone, backers vote with stake-weighted power, and
//! a passed vote releases exactly that milestone's tranche. Failed projects
//! refund what remains, pro-rata. See docs/SPEC.md §4 and §14.

use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};

pub mod errors;
pub mod events;
pub mod math;
pub mod state;

use errors::CrowdError;
use events::*;
use state::*;

declare_id!("6oG8GG6m7X4RcYtZ2vWVwxzSRAe23PH37e9h3e92Lp1F");

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy)]
pub struct ConfigParams {
    pub min_funding_secs: i64,
    pub max_funding_secs: i64,
    pub milestone_submission_secs: i64,
    pub voting_secs: i64,
    pub quorum_bps: u16,
    pub max_resubmissions: u8,
    pub min_contribution: u64,
}

impl ConfigParams {
    fn validate(&self) -> Result<()> {
        require!(
            self.min_funding_secs > 0
                && self.max_funding_secs >= self.min_funding_secs
                && self.milestone_submission_secs > 0
                && self.voting_secs > 0
                && (1..=10_000).contains(&self.quorum_bps)
                && self.min_contribution >= 1,
            CrowdError::InvalidConfig
        );
        Ok(())
    }

    fn apply(&self, c: &mut Config) {
        c.min_funding_secs = self.min_funding_secs;
        c.max_funding_secs = self.max_funding_secs;
        c.milestone_submission_secs = self.milestone_submission_secs;
        c.voting_secs = self.voting_secs;
        c.quorum_bps = self.quorum_bps;
        c.max_resubmissions = self.max_resubmissions;
        c.min_contribution = self.min_contribution;
    }
}

fn now() -> Result<i64> {
    Ok(Clock::get()?.unix_timestamp)
}

/// Move tokens out of the vault, signed by the Project PDA.
fn pay_from_vault<'info>(
    project: &Account<'info, Project>,
    vault: &Account<'info, TokenAccount>,
    mint: &Account<'info, Mint>,
    to: &Account<'info, TokenAccount>,
    token_program: &Program<'info, Token>,
    amount: u64,
) -> Result<()> {
    let id = project.id.to_le_bytes();
    let seeds: &[&[u8]] = &[b"project", project.creator.as_ref(), &id, &[project.bump]];
    token::transfer_checked(
        CpiContext::new_with_signer(
            token_program.to_account_info(),
            TransferChecked {
                from: vault.to_account_info(),
                mint: mint.to_account_info(),
                to: to.to_account_info(),
                authority: project.to_account_info(),
            },
            &[seeds],
        ),
        amount,
        mint.decimals,
    )
}

#[program]
pub mod crowdcampus {
    use super::*;

    pub fn initialize_config(ctx: Context<InitializeConfig>, params: ConfigParams) -> Result<()> {
        params.validate()?;
        let c = &mut ctx.accounts.config;
        c.admin = ctx.accounts.admin.key();
        c.accepted_mint = ctx.accounts.accepted_mint.key();
        c.bump = ctx.bumps.config;
        params.apply(c);
        emit!(ConfigUpdated { admin: c.admin, accepted_mint: c.accepted_mint });
        Ok(())
    }

    /// Changes affect only projects created afterwards (rules are snapshotted).
    pub fn update_config(ctx: Context<UpdateConfig>, params: ConfigParams) -> Result<()> {
        params.validate()?;
        let c = &mut ctx.accounts.config;
        c.accepted_mint = ctx.accounts.accepted_mint.key();
        params.apply(c);
        emit!(ConfigUpdated { admin: c.admin, accepted_mint: c.accepted_mint });
        Ok(())
    }

    pub fn create_project(
        ctx: Context<CreateProject>,
        id: u64,
        goal: u64,
        funding_secs: i64,
        milestone_bps: [u16; 5],
        metadata_hash: [u8; 32],
    ) -> Result<()> {
        let config = &ctx.accounts.config;
        require!(goal > 0, CrowdError::ZeroGoal);
        let count = math::milestone_count(&milestone_bps).ok_or(CrowdError::InvalidMilestones)?;
        require!(
            funding_secs >= config.min_funding_secs && funding_secs <= config.max_funding_secs,
            CrowdError::InvalidDuration
        );
        let deadline = now()?.checked_add(funding_secs).ok_or(CrowdError::MathOverflow)?;

        let p = &mut ctx.accounts.project;
        p.creator = ctx.accounts.creator.key();
        p.mint = ctx.accounts.mint.key();
        p.vault = ctx.accounts.vault.key();
        p.id = id;
        p.goal = goal;
        p.funding_deadline = deadline;
        p.milestone_count = count;
        p.milestone_bps = milestone_bps;
        p.status = ProjectStatus::Funding;
        p.milestone_state = MilestoneState::AwaitingSubmission;
        p.metadata_hash = metadata_hash;
        p.min_contribution = config.min_contribution;
        p.milestone_submission_secs = config.milestone_submission_secs;
        p.voting_secs = config.voting_secs;
        p.quorum_bps = config.quorum_bps;
        p.max_resubmissions = config.max_resubmissions;
        p.bump = ctx.bumps.project;

        emit!(ProjectCreated {
            project: p.key(),
            creator: p.creator,
            id,
            goal,
            funding_deadline: deadline,
            milestone_count: count,
            metadata_hash,
        });
        Ok(())
    }

    pub fn fund_project(ctx: Context<FundProject>, amount: u64) -> Result<()> {
        let p = &ctx.accounts.project;
        require!(p.status == ProjectStatus::Funding, CrowdError::WrongStatus);
        require!(now()? < p.funding_deadline, CrowdError::FundingClosed);
        require!(amount >= p.min_contribution, CrowdError::BelowMinimum);
        require_keys_neq!(ctx.accounts.backer.key(), p.creator, CrowdError::CreatorNotAllowed);

        token::transfer_checked(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                TransferChecked {
                    from: ctx.accounts.backer_token.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                    authority: ctx.accounts.backer.to_account_info(),
                },
            ),
            amount,
            ctx.accounts.mint.decimals,
        )?;

        let r = &mut ctx.accounts.backer_record;
        let p = &mut ctx.accounts.project;
        if r.amount == 0 {
            r.project = p.key();
            r.backer = ctx.accounts.backer.key();
            r.bump = ctx.bumps.backer_record;
            p.backer_count = p.backer_count.checked_add(1).ok_or(CrowdError::MathOverflow)?;
        }
        r.amount = r.amount.checked_add(amount).ok_or(CrowdError::MathOverflow)?;
        p.raised = p.raised.checked_add(amount).ok_or(CrowdError::MathOverflow)?;

        emit!(ProjectFunded { project: p.key(), backer: r.backer, amount, raised: p.raised });
        Ok(())
    }

    /// Permissionless once the funding deadline has passed.
    pub fn close_funding(ctx: Context<CloseFunding>) -> Result<()> {
        let p = &mut ctx.accounts.project;
        require!(p.status == ProjectStatus::Funding, CrowdError::WrongStatus);
        let t = now()?;
        require!(t >= p.funding_deadline, CrowdError::FundingStillOpen);

        let success = p.raised >= p.goal;
        if success {
            p.status = ProjectStatus::Active;
            p.current_attempt = 0;
            p.milestone_state = MilestoneState::AwaitingSubmission;
            p.next_milestone_deadline =
                t.checked_add(p.milestone_submission_secs).ok_or(CrowdError::MathOverflow)?;
        } else {
            p.status = ProjectStatus::Failed;
            p.refund_pool = p.raised;
        }
        emit!(FundingClosed { project: p.key(), raised: p.raised, success });
        Ok(())
    }

    /// First submission of the current milestone.
    pub fn submit_milestone(ctx: Context<SubmitMilestone>, evidence_hash: [u8; 32], evidence_uri: String) -> Result<()> {
        let p = &mut ctx.accounts.project;
        require!(p.status == ProjectStatus::Active, CrowdError::WrongStatus);
        require!(
            p.milestone_state == MilestoneState::AwaitingSubmission && p.current_attempt == 0,
            CrowdError::WrongMilestoneState
        );
        require!(p.released_count < p.milestone_count, CrowdError::NoMilestoneLeft);
        require!(evidence_uri.len() <= MAX_EVIDENCE_URI, CrowdError::UriTooLong);
        let t = now()?;
        require!(t <= p.next_milestone_deadline, CrowdError::SubmissionDeadlinePassed);

        let m = &mut ctx.accounts.milestone;
        m.project = p.key();
        m.index = p.released_count;
        m.attempt = 0;
        m.bump = ctx.bumps.milestone;
        open_vote(p, m, evidence_hash, evidence_uri, t)
    }

    /// Retry after a Rejected or Expired vote, within max_resubmissions.
    pub fn resubmit_milestone(ctx: Context<ResubmitMilestone>, evidence_hash: [u8; 32], evidence_uri: String) -> Result<()> {
        let p = &mut ctx.accounts.project;
        require!(p.status == ProjectStatus::Active, CrowdError::WrongStatus);
        require!(
            matches!(p.milestone_state, MilestoneState::Rejected | MilestoneState::Expired),
            CrowdError::WrongMilestoneState
        );
        require!(
            p.current_attempt >= 1 && p.current_attempt <= p.max_resubmissions,
            CrowdError::ResubmissionLimit
        );
        require!(evidence_uri.len() <= MAX_EVIDENCE_URI, CrowdError::UriTooLong);
        let t = now()?;
        require!(t <= p.next_milestone_deadline, CrowdError::SubmissionDeadlinePassed);

        let m = &mut ctx.accounts.milestone;
        m.attempt = p.current_attempt;
        open_vote(p, m, evidence_hash, evidence_uri, t)
    }

    pub fn vote_on_milestone(ctx: Context<VoteOnMilestone>, approve: bool) -> Result<()> {
        let p = &ctx.accounts.project;
        let m = &mut ctx.accounts.milestone;
        require!(p.status == ProjectStatus::Active, CrowdError::WrongStatus);
        require!(m.status == MilestoneStatus::Voting, CrowdError::WrongMilestoneState);
        require!(now()? < m.voting_deadline, CrowdError::VotingClosed);
        require_keys_neq!(ctx.accounts.voter.key(), p.creator, CrowdError::CreatorNotAllowed);
        let weight = ctx.accounts.backer_record.amount;
        require!(weight > 0, CrowdError::NotABacker);

        if approve {
            m.approve_weight = m.approve_weight.checked_add(weight).ok_or(CrowdError::MathOverflow)?;
        } else {
            m.reject_weight = m.reject_weight.checked_add(weight).ok_or(CrowdError::MathOverflow)?;
        }
        let v = &mut ctx.accounts.vote_record;
        v.approve = approve;
        v.weight = weight;
        v.bump = ctx.bumps.vote_record;

        emit!(VoteCast { project: p.key(), index: m.index, voter: ctx.accounts.voter.key(), approve, weight });
        Ok(())
    }

    /// Permissionless. Early pass/reject before the deadline; quorum + majority after.
    pub fn finalize_vote(ctx: Context<FinalizeVote>) -> Result<()> {
        let p = &mut ctx.accounts.project;
        let m = &mut ctx.accounts.milestone;
        require!(p.status == ProjectStatus::Active, CrowdError::WrongStatus);
        require!(m.status == MilestoneStatus::Voting, CrowdError::WrongMilestoneState);
        let t = now()?;
        let result = math::outcome(m.approve_weight, m.reject_weight, p.raised, p.quorum_bps, t >= m.voting_deadline)
            .ok_or(CrowdError::MathOverflow)?;

        let (status, state, code) = match result {
            math::Outcome::Pending => return err!(CrowdError::VotingStillOpen),
            math::Outcome::Passed => (MilestoneStatus::Passed, MilestoneState::Passed, 1),
            math::Outcome::Rejected => (MilestoneStatus::Rejected, MilestoneState::Rejected, 2),
            math::Outcome::Expired => (MilestoneStatus::Expired, MilestoneState::Expired, 3),
        };
        m.status = status;
        p.milestone_state = state;
        if code != 1 {
            p.current_attempt = p.current_attempt.checked_add(1).ok_or(CrowdError::MathOverflow)?;
            p.next_milestone_deadline =
                t.checked_add(p.milestone_submission_secs).ok_or(CrowdError::MathOverflow)?;
        }
        emit!(VoteFinalized {
            project: p.key(),
            index: m.index,
            attempt: m.attempt,
            approve_weight: m.approve_weight,
            reject_weight: m.reject_weight,
            result: code,
        });
        Ok(())
    }

    /// Permissionless: pays the passed milestone's tranche to the creator.
    pub fn release_funds(ctx: Context<ReleaseFunds>) -> Result<()> {
        let p = &ctx.accounts.project;
        require!(p.status == ProjectStatus::Active, CrowdError::WrongStatus);
        require!(
            ctx.accounts.milestone.status == MilestoneStatus::Passed && p.milestone_state == MilestoneState::Passed,
            CrowdError::WrongMilestoneState
        );
        let i = p.released_count as usize;
        let is_last = i + 1 == p.milestone_count as usize;
        let amount = math::tranche(p.raised, p.milestone_bps[i], is_last, p.released_total)
            .ok_or(CrowdError::MathOverflow)?;

        pay_from_vault(
            &ctx.accounts.project,
            &ctx.accounts.vault,
            &ctx.accounts.mint,
            &ctx.accounts.creator_token,
            &ctx.accounts.token_program,
            amount,
        )?;

        let p = &mut ctx.accounts.project;
        ctx.accounts.milestone.status = MilestoneStatus::Released;
        p.released_total = p.released_total.checked_add(amount).ok_or(CrowdError::MathOverflow)?;
        p.released_count += 1;
        p.current_attempt = 0;
        let completed = p.released_count == p.milestone_count;
        if completed {
            p.status = ProjectStatus::Completed;
            p.milestone_state = MilestoneState::AwaitingSubmission;
        } else {
            p.milestone_state = MilestoneState::AwaitingSubmission;
            p.next_milestone_deadline =
                now()?.checked_add(p.milestone_submission_secs).ok_or(CrowdError::MathOverflow)?;
        }
        emit!(FundsReleased {
            project: p.key(),
            index: i as u8,
            amount,
            released_total: p.released_total,
            completed,
        });
        Ok(())
    }

    /// Permissionless: fail an Active project whose milestone was rejected past
    /// the resubmission limit, or whose creator missed a submission deadline.
    /// Voting and Passed are exempt so approved work can't be griefed.
    pub fn mark_project_failed(ctx: Context<MarkProjectFailed>) -> Result<()> {
        let p = &mut ctx.accounts.project;
        require!(p.status == ProjectStatus::Active, CrowdError::WrongStatus);
        let state = p.milestone_state;
        let exhausted = matches!(state, MilestoneState::Rejected | MilestoneState::Expired)
            && p.current_attempt > p.max_resubmissions;
        let abandoned = matches!(
            state,
            MilestoneState::AwaitingSubmission | MilestoneState::Rejected | MilestoneState::Expired
        ) && now()? > p.next_milestone_deadline;
        require!(exhausted || abandoned, CrowdError::CannotFailYet);

        p.status = ProjectStatus::Failed;
        p.refund_pool = p.raised.checked_sub(p.released_total).ok_or(CrowdError::MathOverflow)?;
        emit!(ProjectFailed { project: p.key(), refund_pool: p.refund_pool });
        Ok(())
    }

    pub fn refund_backer(ctx: Context<RefundBacker>) -> Result<()> {
        let p = &ctx.accounts.project;
        let r = &ctx.accounts.backer_record;
        require!(p.status == ProjectStatus::Failed, CrowdError::WrongStatus);
        require!(r.amount > 0, CrowdError::NothingToRefund);
        require!(!r.refunded, CrowdError::AlreadyRefunded);

        let is_last = p.refunded_count.checked_add(1).ok_or(CrowdError::MathOverflow)? == p.backer_count;
        let amount = math::refund(r.amount, p.refund_pool, p.raised, is_last, p.refunded_total)
            .ok_or(CrowdError::MathOverflow)?;
        if amount > 0 {
            pay_from_vault(
                &ctx.accounts.project,
                &ctx.accounts.vault,
                &ctx.accounts.mint,
                &ctx.accounts.backer_token,
                &ctx.accounts.token_program,
                amount,
            )?;
        }

        ctx.accounts.backer_record.refunded = true;
        let p = &mut ctx.accounts.project;
        p.refunded_total = p.refunded_total.checked_add(amount).ok_or(CrowdError::MathOverflow)?;
        p.refunded_count += 1;
        emit!(BackerRefunded { project: p.key(), backer: ctx.accounts.backer.key(), amount });
        Ok(())
    }
}

fn open_vote(
    p: &mut Account<Project>,
    m: &mut Account<Milestone>,
    evidence_hash: [u8; 32],
    evidence_uri: String,
    t: i64,
) -> Result<()> {
    m.evidence_hash = evidence_hash;
    m.evidence_uri = evidence_uri;
    m.approve_weight = 0;
    m.reject_weight = 0;
    m.status = MilestoneStatus::Voting;
    m.voting_deadline = t.checked_add(p.voting_secs).ok_or(CrowdError::MathOverflow)?;
    p.milestone_state = MilestoneState::Voting;
    emit!(MilestoneSubmitted {
        project: p.key(),
        index: m.index,
        attempt: m.attempt,
        evidence_hash,
        voting_deadline: m.voting_deadline,
    });
    Ok(())
}

// ------------------------------------------------------------------ accounts

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    /// Account<Mint> enforces the classic SPL Token program as owner, so Token-2022 mints are rejected.
    pub accepted_mint: Account<'info, Mint>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateConfig<'info> {
    pub admin: Signer<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
    pub accepted_mint: Account<'info, Mint>,
}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct CreateProject<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(address = config.accepted_mint @ CrowdError::WrongMint)]
    pub mint: Account<'info, Mint>,
    #[account(
        init,
        payer = creator,
        space = 8 + Project::INIT_SPACE,
        seeds = [b"project", creator.key().as_ref(), &id.to_le_bytes()],
        bump
    )]
    pub project: Account<'info, Project>,
    #[account(
        init,
        payer = creator,
        seeds = [b"vault", project.key().as_ref()],
        bump,
        token::mint = mint,
        token::authority = project
    )]
    pub vault: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct FundProject<'info> {
    #[account(mut)]
    pub backer: Signer<'info>,
    #[account(mut, has_one = mint, has_one = vault)]
    pub project: Account<'info, Project>,
    pub mint: Account<'info, Mint>,
    #[account(mut)]
    pub vault: Account<'info, TokenAccount>,
    #[account(
        mut,
        token::mint = mint,
        constraint = backer_token.owner == backer.key() @ CrowdError::WrongTokenOwner
    )]
    pub backer_token: Account<'info, TokenAccount>,
    #[account(
        init_if_needed,
        payer = backer,
        space = 8 + BackerRecord::INIT_SPACE,
        seeds = [b"backer", project.key().as_ref(), backer.key().as_ref()],
        bump
    )]
    pub backer_record: Account<'info, BackerRecord>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CloseFunding<'info> {
    #[account(mut)]
    pub project: Account<'info, Project>,
}

#[derive(Accounts)]
pub struct SubmitMilestone<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    #[account(mut, has_one = creator)]
    pub project: Account<'info, Project>,
    #[account(
        init,
        payer = creator,
        space = 8 + Milestone::INIT_SPACE,
        seeds = [b"milestone", project.key().as_ref(), &[project.released_count]],
        bump
    )]
    pub milestone: Account<'info, Milestone>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ResubmitMilestone<'info> {
    pub creator: Signer<'info>,
    #[account(mut, has_one = creator)]
    pub project: Account<'info, Project>,
    #[account(
        mut,
        seeds = [b"milestone", project.key().as_ref(), &[project.released_count]],
        bump = milestone.bump
    )]
    pub milestone: Account<'info, Milestone>,
}

#[derive(Accounts)]
pub struct VoteOnMilestone<'info> {
    #[account(mut)]
    pub voter: Signer<'info>,
    pub project: Account<'info, Project>,
    #[account(
        mut,
        seeds = [b"milestone", project.key().as_ref(), &[project.released_count]],
        bump = milestone.bump
    )]
    pub milestone: Account<'info, Milestone>,
    #[account(
        seeds = [b"backer", project.key().as_ref(), voter.key().as_ref()],
        bump = backer_record.bump
    )]
    pub backer_record: Account<'info, BackerRecord>,
    /// Its existence blocks a second vote in the same (milestone, attempt).
    #[account(
        init,
        payer = voter,
        space = 8 + VoteRecord::INIT_SPACE,
        seeds = [
            b"vote",
            project.key().as_ref(),
            &[project.released_count],
            &[milestone.attempt],
            voter.key().as_ref()
        ],
        bump
    )]
    pub vote_record: Account<'info, VoteRecord>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct FinalizeVote<'info> {
    #[account(mut)]
    pub project: Account<'info, Project>,
    #[account(
        mut,
        seeds = [b"milestone", project.key().as_ref(), &[project.released_count]],
        bump = milestone.bump
    )]
    pub milestone: Account<'info, Milestone>,
}

#[derive(Accounts)]
pub struct ReleaseFunds<'info> {
    #[account(mut, has_one = mint, has_one = vault)]
    pub project: Account<'info, Project>,
    #[account(
        mut,
        seeds = [b"milestone", project.key().as_ref(), &[project.released_count]],
        bump = milestone.bump
    )]
    pub milestone: Account<'info, Milestone>,
    pub mint: Account<'info, Mint>,
    #[account(mut)]
    pub vault: Account<'info, TokenAccount>,
    #[account(
        mut,
        token::mint = mint,
        constraint = creator_token.owner == project.creator @ CrowdError::WrongTokenOwner
    )]
    pub creator_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct MarkProjectFailed<'info> {
    #[account(mut)]
    pub project: Account<'info, Project>,
}

#[derive(Accounts)]
pub struct RefundBacker<'info> {
    pub backer: Signer<'info>,
    #[account(mut, has_one = mint, has_one = vault)]
    pub project: Account<'info, Project>,
    #[account(
        mut,
        seeds = [b"backer", project.key().as_ref(), backer.key().as_ref()],
        bump = backer_record.bump
    )]
    pub backer_record: Account<'info, BackerRecord>,
    pub mint: Account<'info, Mint>,
    #[account(mut)]
    pub vault: Account<'info, TokenAccount>,
    #[account(
        mut,
        token::mint = mint,
        constraint = backer_token.owner == backer.key() @ CrowdError::WrongTokenOwner
    )]
    pub backer_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}
