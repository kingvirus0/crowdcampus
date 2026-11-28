use anchor_lang::prelude::*;

#[event]
pub struct ConfigUpdated {
    pub admin: Pubkey,
    pub accepted_mint: Pubkey,
}

#[event]
pub struct ProjectCreated {
    pub project: Pubkey,
    pub creator: Pubkey,
    pub id: u64,
    pub goal: u64,
    pub funding_deadline: i64,
    pub milestone_count: u8,
    pub metadata_hash: [u8; 32],
}

#[event]
pub struct ProjectFunded {
    pub project: Pubkey,
    pub backer: Pubkey,
    pub amount: u64,
    pub raised: u64,
}

#[event]
pub struct FundingClosed {
    pub project: Pubkey,
    pub raised: u64,
    pub success: bool,
}

#[event]
pub struct MilestoneSubmitted {
    pub project: Pubkey,
    pub index: u8,
    pub attempt: u8,
    pub evidence_hash: [u8; 32],
    pub voting_deadline: i64,
}

#[event]
pub struct VoteCast {
    pub project: Pubkey,
    pub index: u8,
    pub voter: Pubkey,
    pub approve: bool,
    pub weight: u64,
}

#[event]
pub struct VoteFinalized {
    pub project: Pubkey,
    pub index: u8,
    pub attempt: u8,
    pub approve_weight: u64,
    pub reject_weight: u64,
    /// 1 = passed, 2 = rejected, 3 = expired
    pub result: u8,
}

#[event]
pub struct FundsReleased {
    pub project: Pubkey,
    pub index: u8,
    pub amount: u64,
    pub released_total: u64,
    pub completed: bool,
}

#[event]
pub struct ProjectFailed {
    pub project: Pubkey,
    pub refund_pool: u64,
}

#[event]
pub struct BackerRefunded {
    pub project: Pubkey,
    pub backer: Pubkey,
    pub amount: u64,
}
