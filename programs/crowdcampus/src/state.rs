use anchor_lang::prelude::*;

use crate::math::MAX_MILESTONES;

pub const MAX_EVIDENCE_URI: usize = 200;

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    pub accepted_mint: Pubkey,
    pub min_funding_secs: i64,
    pub max_funding_secs: i64,
    pub milestone_submission_secs: i64,
    pub voting_secs: i64,
    pub quorum_bps: u16,
    pub max_resubmissions: u8,
    pub min_contribution: u64,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum ProjectStatus {
    Funding,
    Active,
    Completed,
    Failed,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum MilestoneState {
    /// No milestone in flight (funding, or waiting for the creator's next submission).
    AwaitingSubmission,
    Voting,
    Passed,
    Rejected,
    Expired,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum MilestoneStatus {
    Voting,
    Passed,
    Rejected,
    Expired,
    Released,
}

#[account]
#[derive(InitSpace)]
pub struct Project {
    pub creator: Pubkey,
    pub mint: Pubkey,
    pub vault: Pubkey,
    pub id: u64,
    pub goal: u64,
    pub raised: u64,
    pub released_total: u64,
    pub refunded_total: u64,
    pub refund_pool: u64,
    pub refunded_count: u32,
    pub backer_count: u32,
    pub funding_deadline: i64,
    pub next_milestone_deadline: i64,
    pub milestone_count: u8,
    pub milestone_bps: [u16; MAX_MILESTONES],
    pub released_count: u8,
    pub current_attempt: u8,
    pub status: ProjectStatus,
    pub milestone_state: MilestoneState,
    pub metadata_hash: [u8; 32],
    // Governance rules snapshotted from Config at creation (spec §14.1):
    // later config changes never alter rules on money already pledged.
    pub min_contribution: u64,
    pub milestone_submission_secs: i64,
    pub voting_secs: i64,
    pub quorum_bps: u16,
    pub max_resubmissions: u8,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct BackerRecord {
    pub project: Pubkey,
    pub backer: Pubkey,
    pub amount: u64,
    pub refunded: bool,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Milestone {
    pub project: Pubkey,
    pub index: u8,
    pub evidence_hash: [u8; 32],
    #[max_len(MAX_EVIDENCE_URI)]
    pub evidence_uri: String,
    pub voting_deadline: i64,
    pub approve_weight: u64,
    pub reject_weight: u64,
    pub attempt: u8,
    pub status: MilestoneStatus,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct VoteRecord {
    pub approve: bool,
    pub weight: u64,
    pub bump: u8,
}
