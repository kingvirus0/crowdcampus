use anchor_lang::prelude::*;

#[error_code]
pub enum CrowdError {
    #[msg("Invalid config bounds")]
    InvalidConfig,
    #[msg("Mint does not match the accepted mint")]
    WrongMint,
    #[msg("Goal must be greater than zero")]
    ZeroGoal,
    #[msg("Milestones must be 1-5 contiguous shares of at least 5% that add up to 100%")]
    InvalidMilestones,
    #[msg("Funding duration is outside the allowed range")]
    InvalidDuration,
    #[msg("Project is not in the required status")]
    WrongStatus,
    #[msg("The funding deadline has passed")]
    FundingClosed,
    #[msg("The funding deadline has not passed yet")]
    FundingStillOpen,
    #[msg("Contribution is below the project minimum")]
    BelowMinimum,
    #[msg("Creators cannot fund or vote on their own project")]
    CreatorNotAllowed,
    #[msg("Evidence URI is longer than 200 characters")]
    UriTooLong,
    #[msg("Milestone is not in the required state")]
    WrongMilestoneState,
    #[msg("All milestones are already released")]
    NoMilestoneLeft,
    #[msg("Resubmission limit reached")]
    ResubmissionLimit,
    #[msg("The submission deadline has passed")]
    SubmissionDeadlinePassed,
    #[msg("Voting is closed")]
    VotingClosed,
    #[msg("Voting is still open and no early result was reached")]
    VotingStillOpen,
    #[msg("Only backers with a contribution can vote")]
    NotABacker,
    #[msg("Project cannot be marked failed yet")]
    CannotFailYet,
    #[msg("Nothing to refund")]
    NothingToRefund,
    #[msg("Already refunded")]
    AlreadyRefunded,
    #[msg("Token account owner is wrong")]
    WrongTokenOwner,
    #[msg("Arithmetic overflow")]
    MathOverflow,
}
