use anchor_lang::prelude::*;

declare_id!("HdC3u771yvJzw8mxaBxDtiGri7Dzx7KaSEm2XLhzQbwN");

#[program]
pub mod crowdcampus {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        msg!("Greetings from: {:?}", ctx.program_id);
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Initialize {}
