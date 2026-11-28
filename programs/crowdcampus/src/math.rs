//! Escrow arithmetic. Every computation uses u128 intermediates and checked
//! operations; callers map `None` to `CrowdError::MathOverflow`.

pub const BPS_DENOM: u64 = 10_000;
pub const MAX_MILESTONES: usize = 5;
pub const MIN_TRANCHE_BPS: u16 = 500;

/// Number of active milestones: the contiguous nonzero prefix of `bps`.
/// Returns None if the layout is invalid (holes, tranche < 5%, sum != 100%).
pub fn milestone_count(bps: &[u16; MAX_MILESTONES]) -> Option<u8> {
    let count = bps.iter().take_while(|b| **b != 0).count();
    if count == 0 || bps[count..].iter().any(|b| *b != 0) {
        return None;
    }
    if bps[..count].iter().any(|b| *b < MIN_TRANCHE_BPS) {
        return None;
    }
    let sum: u64 = bps[..count].iter().map(|b| *b as u64).sum();
    (sum == BPS_DENOM).then_some(count as u8)
}

/// Tranche `i`: floor(raised * bps / 10_000). The final milestone releases
/// whatever is left (`raised - released_total`) so rounding dust is never stranded.
pub fn tranche(raised: u64, bps: u16, is_last: bool, released_total: u64) -> Option<u64> {
    if is_last {
        return raised.checked_sub(released_total);
    }
    let v = (raised as u128).checked_mul(bps as u128)?.checked_div(BPS_DENOM as u128)?;
    u64::try_from(v).ok()
}

/// Pro-rata refund: floor(amount * pool / raised). The last claimant receives
/// `pool - refunded_total`, absorbing all integer dust.
pub fn refund(amount: u64, pool: u64, raised: u64, is_last: bool, refunded_total: u64) -> Option<u64> {
    if is_last {
        return pool.checked_sub(refunded_total);
    }
    if raised == 0 {
        return Some(0);
    }
    let v = (amount as u128).checked_mul(pool as u128)?.checked_div(raised as u128)?;
    u64::try_from(v).ok()
}

/// Vote outcome. `deadline_reached` = clock >= voting_deadline.
#[derive(Debug, PartialEq, Eq)]
pub enum Outcome {
    Pending,
    Passed,
    Rejected,
    Expired,
}

pub fn outcome(approve: u64, reject: u64, raised: u64, quorum_bps: u16, deadline_reached: bool) -> Option<Outcome> {
    let raised = raised as u128;
    let (a, r) = (approve as u128, reject as u128);
    if a.checked_mul(2)? > raised {
        return Some(Outcome::Passed);
    }
    if r.checked_mul(2)? >= raised {
        return Some(Outcome::Rejected);
    }
    if !deadline_reached {
        return Some(Outcome::Pending);
    }
    let cast = a.checked_add(r)?;
    if cast.checked_mul(BPS_DENOM as u128)? >= (quorum_bps as u128).checked_mul(raised)? {
        Some(if a > r { Outcome::Passed } else { Outcome::Rejected })
    } else {
        Some(Outcome::Expired)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn milestone_layouts() {
        assert_eq!(milestone_count(&[10_000, 0, 0, 0, 0]), Some(1));
        assert_eq!(milestone_count(&[5_000, 3_000, 2_000, 0, 0]), Some(3));
        assert_eq!(milestone_count(&[2_000; 5]), Some(5));
        assert_eq!(milestone_count(&[0; 5]), None); // none
        assert_eq!(milestone_count(&[5_000, 0, 5_000, 0, 0]), None); // hole
        assert_eq!(milestone_count(&[9_600, 400, 0, 0, 0]), None); // < 5%
        assert_eq!(milestone_count(&[5_000, 4_000, 0, 0, 0]), None); // sum 90%
    }

    #[test]
    fn tranches_sum_exactly_to_raised() {
        for raised in [1u64, 7, 100, 999_999, 10_000_001, u64::MAX / 2] {
            let bps = [3_333u16, 3_333, 3_334];
            let mut released = 0u64;
            for (i, b) in bps.iter().enumerate() {
                let t = tranche(raised, *b, i == bps.len() - 1, released).unwrap();
                released += t;
            }
            assert_eq!(released, raised, "raised={raised}");
        }
    }

    #[test]
    fn refunds_drain_pool_exactly() {
        // 33 / 33 / 34 units, 50% already released: pool = 50.
        let amounts = [33u64, 33, 34];
        let raised = 100;
        let pool = 50;
        let mut refunded = 0;
        for (i, a) in amounts.iter().enumerate() {
            refunded += refund(*a, pool, raised, i == amounts.len() - 1, refunded).unwrap();
        }
        assert_eq!(refunded, pool);
    }

    #[test]
    fn tiny_backer_floors_to_zero() {
        assert_eq!(refund(1, 1, 3, false, 0), Some(0));
    }

    #[test]
    fn vote_rules() {
        use Outcome::*;
        assert_eq!(outcome(51, 0, 100, 2000, false), Some(Passed)); // early pass
        assert_eq!(outcome(50, 0, 100, 2000, false), Some(Pending)); // exactly half is not a majority of raised
        assert_eq!(outcome(0, 50, 100, 2000, false), Some(Rejected)); // early reject at half
        assert_eq!(outcome(15, 10, 100, 2000, true), Some(Passed)); // quorum 25% >= 20%, majority approve
        assert_eq!(outcome(10, 10, 100, 2000, true), Some(Rejected)); // tie rejects
        assert_eq!(outcome(10, 9, 100, 2000, true), Some(Expired)); // 19% < quorum
        assert_eq!(outcome(10, 10, 100, 2000, false), Some(Pending));
    }
}
