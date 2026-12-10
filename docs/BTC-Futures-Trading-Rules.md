# BTC Futures Trading Rules

> Consolidated and updated from `Trading.md` and `Trading-rules.md`, incorporating the user's latest decisions.
>
> Status: Working version. Parameters marked **Pending Confirmation** are not finalized.

## Table of Contents
1. Trading Configuration
2. Trading Principles & Discipline
3. LONG / SHORT Entry Strategy
4. Adaptive DCA Strategy
5. Take Profit Strategy – 70/30
6. Partial Stop Loss & Buy Back – Account 1
7. Risk & Margin Management
8. Pre-Trade Checklist
9. Trading Mindset
10. Pending Parameters & Decisions

---

## 1. Trading Configuration

### 1.1. Trading Parameters

| Parameter | Rule |
|---|---:|
| Exchange | OKX |
| Initial Balance | 2,000 USDT |
| Asset | BTC only |
| Direction | LONG / SHORT |
| Leverage | 3x |
| Volume / Entry | 1,000 USDT |
| Approximate Margin / Entry | 333.33 USDT |
| Maximum Entries | 3 / Campaign |
| Maximum Active Campaigns | 1 |
| Maximum Campaign Volume | 3,000 USDT |
| Maximum Campaign Margin | 1,000 USDT |

### 1.2. Account Structure
- **Account 1:** Initial Entry.
- **Account 2:** DCA Entry 1.
- **Account 3:** DCA Entry 2.
- Each Account independently manages Entry Price, Volume, PnL and Take Profit.
- Maximum 3 Entries per Campaign.
- Entry 2 and Entry 3 are optional; the strategy does not require using all available Entries.
- No additional Entry is allowed after Entry 3.

### 1.3. General Trading Rules
- Only trade BTC.
- Maintain only one Active Campaign and one Direction at a time.
- Do not open LONG and SHORT simultaneously on BTC.
- Do not change Direction during an active Campaign.
- Do not arbitrarily increase Volume or Leverage.
- Check total Exposure and Margin before opening a position.
- Do not use Reserve Capital to rescue an existing position.

---

## 2. Trading Principles & Discipline

### 2.1. Trading Mistakes to Avoid

| Mistake | Description |
|---|---|
| Trading ALTCOINS | Trading deeply depreciated, highly volatile assets that may continue declining. |
| Too Many Trading Pairs | Opening too many pairs makes Volume and total Exposure difficult to control. |
| Increasing Volume Too Quickly | Opening too many positions within a short period and consuming excessive Margin. |
| Emotional DCA | Predicting market bottoms or tops and increasing Volume to improve the average Entry Price. |
| Chasing Funding | Entering positions solely because Funding is negative or positive, without considering adverse price movement. |
| Revenge Trading | Trading to recover previous losses, resulting in impulsive decisions and deviation from the plan. |

### 2.2. Discipline Rules
- No Revenge Trading or FOMO.
- Do not enter positions to recover previous losses.
- Do not enter positions solely because Funding is negative or positive.
- Do not increase Volume to rescue losing positions or improve the average Entry Price.
- Do not trade when angry, anxious or under financial pressure.
- Do not open a new Campaign simply because the previous Campaign has closed.
- Accept that staying out of the market is a valid decision.
- Follow the predefined Trading Plan; do not change the strategy because of emotions.

---

## 3. LONG / SHORT Entry Strategy

### 3.1. LONG Strategy

**Market Conditions**
- Prefer bullish market conditions.
- Wait for a Pullback to Support and confirmation of buying pressure.
- Do not LONG solely because price has dropped significantly or Funding is negative.
- Define Entry, Take Profit, Stop Loss and Risk/Reward before entering.

| Component | LONG Rule |
|---|---|
| Entry | Pullback to Support + Confirmation |
| DCA Trigger | Price declines to DCA Trigger |
| DCA Interval | Minimum 72 hours |
| Volume | 1,000 USDT / Entry |
| Leverage | 3x |
| TP1 | Price increases 5% from Entry Price; close 70% |
| TP2 | Price increases another 5% from TP1; close remaining 30% |
| Stop Loss | According to Campaign Risk Limit |
| Maximum Entries | 3 |

**Do Not LONG When:**
- A strong bearish trend has no confirmed reversal signal.
- Price has only dropped significantly without a valid Entry signal.
- Funding is the only reason for entering.
- The purpose is to recover previous losses.
- The Campaign has reached its Risk Limit.

### 3.2. SHORT Strategy

**Market Conditions**
- Prefer bearish market conditions.
- Wait for a Retest of Resistance and confirmation of selling pressure.
- Do not SHORT solely because price has increased significantly or Funding is positive.
- Define Entry, Take Profit, Stop Loss and Risk/Reward before entering.

| Component | SHORT Rule |
|---|---|
| Entry | Retest Resistance + Confirmation |
| DCA Trigger | Price increases to DCA Trigger |
| DCA Interval | Minimum 72 hours |
| Volume | 1,000 USDT / Entry |
| Leverage | 3x |
| TP1 | Price decreases 5% from Entry Price; close 70% |
| TP2 | Price decreases another 5% from TP1; close remaining 30% |
| Stop Loss | According to Campaign Risk Limit |
| Maximum Entries | 3 |

**Do Not SHORT When:**
- A strong bullish trend has no confirmed reversal signal.
- Price has only increased significantly without a valid Entry signal.
- Funding is the only reason for entering.
- The purpose is to recover previous losses.
- The Campaign has reached its Risk Limit.

### 3.3. Common LONG / SHORT Rules
- Only choose a Direction that matches market conditions; holding no position is acceptable.
- Do not change Direction during an active Campaign.
- Do not open LONG and SHORT simultaneously on BTC.
- DCA and Buy Back must never violate Campaign Risk Limits.
- TP targets are price targets and do not include Trading Fees, Funding Fees or Slippage.

---

## 4. Adaptive DCA Strategy

### 4.1. DCA Deviation by BTC Price Zone

| BTC Price at Latest Entry | DCA Deviation |
|---|---:|
| Above $80K | 15% |
| $60K–$80K | 10% |
| $40K–$60K | 5% |
| At or below $40K | 5% |

- **DCA Zone Reference:** Entry.
- Determine DCA Deviation using BTC price when the latest Entry is filled.
- Lock the selected DCA Deviation for the next DCA.
- Do not change DCA Deviation while waiting for the trigger.

### 4.2. DCA Trigger Conditions

Both conditions must be satisfied:
1. **Price Condition:** Market price reaches the DCA Deviation relative to the latest Entry.
2. **Time Condition:** At least 72 hours have passed since the latest Entry was filled.

**Trigger Price Formulas**
- LONG: `Trigger Price = Last Entry Price × (1 - DCA%)`.
- SHORT: `Trigger Price = Last Entry Price × (1 + DCA%)`.

### 4.3. DCA Timing Rules
- Minimum interval between Entries: 72 hours.
- If the price condition is reached on day 4 or 5, execute DCA immediately, provided all Risk Limits remain satisfied.
- If 72 hours have passed but the price condition has not been reached, continue waiting.
- If the price threshold is reached before 72 hours, wait until the minimum interval is satisfied.
- Reset the timer after each new Entry is filled.
- Measure elapsed time from the actual fill time.
- Each Entry can trigger DCA only once.
- Do not DCA solely because the market moves against the position.
- Entry 2 and Entry 3 are optional.
- Risk Limits always take priority over DCA and Buy Back.

---

## 5. Take Profit Strategy – 70/30

Each Account manages its Take Profit independently.

### 5.1. LONG Take Profit
- **TP1:** Price increases 5% from Entry Price; close 70% of the position.
- **TP2:** Price increases another 5% from TP1; close the remaining 30%.
- TP2 represents a 10.25% increase from the original Entry Price.

### 5.2. SHORT Take Profit
- **TP1:** Price decreases 5% from Entry Price; close 70% of the position.
- **TP2:** Price decreases another 5% from TP1; close the remaining 30%.
- TP2 represents a 9.75% decrease from the original Entry Price.

### 5.3. TP Management Rules
- Calculate TP independently for each Account.
- Do not use the average Entry Price of the entire Campaign to calculate individual Account TP.
- After Buy Back, recalculate Account 1's average Entry Price and reset its TP.
- TP targets do not include Trading Fees, Funding Fees or Slippage.

---

## 6. Partial Stop Loss & Buy Back – Account 1

### 6.1. Partial Stop Loss
- The previous fixed trigger of **Account 1 PnL = -100 USD is replaced** by the Campaign Loss Limit.
- When the Campaign Loss Limit is reached, close 50% of Account 1's initial position Volume, provided this Partial Stop Loss has not already been executed.
- Keep the remaining 50% of Account 1's initial position open.
- Do not automatically close the remaining 50% after Partial Stop Loss.
- Reaching the Campaign Loss Limit also activates the Campaign risk controls in Section 7.2. Partial Stop Loss does not authorize further DCA or Buy Back.

### 6.2. Buy Back at Entry 3
- When BTC price declines to Account 3's Entry Price, the original strategy specifies buying additional Volume into Account 1.
- Buy Back Volume = `2 × the remaining 50% Volume`.
- Buy Back does not create a new Account or Entry.
- Buy Back does not count as Entry 4.
- **Risk priority:** Buy Back must not be executed if the Campaign Loss Limit has been reached or if any applicable Risk/Margin Limit would be violated.

**Example:**
- Initial Volume: 1 BTC.
- Partial Stop Loss: Close 0.5 BTC.
- Remaining Volume: 0.5 BTC.
- Buy Back Volume: 1 BTC.
- Total position after Buy Back: 1.5 BTC.

### 6.3. Recalculate Average Entry and TP

After an allowed Buy Back:
- Recalculate the weighted average Entry Price of Account 1.
- Cancel or adjust the previous TP orders.
- Set new TP1 and TP2 based on the updated average Entry Price.
- TP1: Increase 5% from the new average Entry Price; close 70% of the total position.
- TP2: Increase another 5% from TP1; close the remaining 30%.

**Formulas:**
```text
Average Entry =
(Remaining Volume × Remaining Entry Price
 + Buy Back Volume × Buy Back Price)
 / Total Volume

TP1 = Average Entry × 1.05
TP2 = TP1 × 1.05
```

---

## 7. Risk & Margin Management

### 7.1. Campaign Loss Limit
- Campaign Loss Limit is dynamic and depends on the current Balance; it is not a fixed 60 USDT limit.
- The user indicated that the usual limit is related to Balance, but the exact multiplier/percentage has **not yet been confirmed**.
- Do not hardcode `60 USDT` or assume `2% of Balance` until the formula is confirmed.

**Recommended Risk Calculation**
```text
Campaign Net PnL = Total Realized PnL + Total Unrealized PnL
Campaign Loss = max(0, -Campaign Net PnL)
```

- Include Realized PnL from positions already closed within the active Campaign.
- Include Unrealized PnL from all positions still open within the active Campaign.
- Exclude Trading Fees and Funding Fees, as requested.
- Compare Campaign Loss with the Campaign Loss Limit.
- Use the same Campaign PnL scope consistently; do not calculate the limit from only one Account while ignoring the other Accounts in the Campaign.

### 7.2. Actions When Campaign Loss Limit Is Reached

When Campaign Loss reaches or exceeds the configured Campaign Loss Limit:
1. Stop opening new Entries.
2. Stop all DCA and Buy Back actions.
3. Execute Account 1 Partial Stop Loss (close 50% of its initial position Volume) if it has not already been executed.
4. Keep the remaining 50% of Account 1 open; do not automatically close it.
5. Do not open a new Campaign while the current Campaign remains active.
6. Continue monitoring the remaining exposure and manage it according to the confirmed position-management rules.

**Important:** Partial Stop Loss reduces Exposure but does not guarantee that the Campaign Loss will remain below the limit. The remaining open position can continue to generate additional losses. The Campaign Loss Limit is therefore a trigger for risk-control actions, not a guaranteed maximum-loss cap.

### 7.3. Other Proposed Risk Limits

The following values were proposed in `Trading-rules.md`. They remain subject to backtesting and confirmation.

| Risk Control | Proposed Limit |
|---|---:|
| Maximum Drawdown | 200 USDT (10% of Initial Balance) |
| Maximum Daily Loss | 60 USDT |
| Maximum Weekly Loss | 100 USDT |
| Soft Drawdown | 100 USDT |
| Hard Drawdown | 200 USDT |
| Consecutive Losing Campaigns | 2 |
| Cooldown after 2 Consecutive Losses | 48 hours |

### 7.4. Drawdown and Loss Monitoring
- Monitor Realized PnL and Unrealized PnL.
- Exclude Trading Fees and Funding Fees from the Risk Calculation defined in Section 7.1.
- When Soft Drawdown is reached, stop opening new Campaigns and review the strategy.
- When Hard Drawdown is reached, stop opening new trades, reduce or close remaining risk in a controlled manner, and lock the system for review.
- Do not use Reserve Capital to rescue positions.

### 7.5. Leverage & Margin Rules
- Fixed Leverage: 3x.
- Maintain a Hard Margin Limit.
- Do not increase Volume if it exceeds the Margin Budget.
- Do not open a new Entry or execute Buy Back if it exceeds the Hard Margin Limit.
- Check total Margin before every transaction.
- Control total Campaign Exposure.

---

## 8. Pre-Trade Checklist

Complete this checklist before every Entry, including DCA Entry 2 and Entry 3.

### A. Market Conditions
- [ ] Asset is BTC.
- [ ] Market trend and conditions have been evaluated.
- [ ] A valid Entry signal matches the LONG/SHORT strategy.
- [ ] Entry is not based solely on an excessive price increase or decrease.

### B. Trading Plan
- [ ] Entry is included in the predefined Trading Plan.
- [ ] Volume is 1,000 USDT and Leverage is 3x.
- [ ] If DCA, the DCA Trigger has been reached and at least 72 hours have passed.
- [ ] Take Profit and Stop Loss have been determined.
- [ ] The number of Entries does not exceed the Campaign limit.

### C. Risk Management
- [ ] Total Exposure and Margin are within their limits.
- [ ] Campaign Loss Limit has not been reached.
- [ ] Daily and Weekly Loss Limits have not been reached.
- [ ] Drawdown has not reached the trading lock threshold.
- [ ] DCA or Buy Back will not violate any Risk Limit.

### D. Emotional Control
- [ ] Not entering to recover previous losses.
- [ ] Not affected by FOMO.
- [ ] Not entering solely because of Funding.
- [ ] Not increasing Volume because of losses.
- [ ] Calm and willing to accept the planned risk.

**Rule:** Do not confirm an Entry until all mandatory conditions are satisfied. The checklist must never override Risk Limits.

---

## 9. Trading Mindset

### 9.1. Mindset Changes

| Old Mindset | Required Mindset |
|---|---|
| A deeply depreciated coin is a LONG opportunity. | A price decline does not automatically mean an asset is cheap. |
| Negative Funding is an opportunity for passive income. | Funding is only one component of total profit and risk. |
| If price moves against the position, continue DCA. | DCA only when predefined strategy conditions are satisfied. |
| Increase Volume to recover losses quickly. | Never increase Volume to rescue a bad decision. |
| Must recover all previous losses. | There is no obligation to recover losses within a specific period. |
| Must trade frequently to make money. | Not trading is also a decision. |
| More Trading Pairs create more opportunities. | Focus on quality opportunities with controllable risk. |
| Fear of missing a price move. | The next opportunity can always appear. |
| Must hold positions until breakeven. | Accepting Stop Loss is part of trading. |
| One losing Campaign means the strategy has failed. | Evaluate a strategy over a sufficiently large series of trades. |

### 9.2. Core Trading Principles
1. **Protect Capital First** – Protect capital before maximizing profit.
2. **No Trade Is Also a Trade** – Do not trade when no suitable opportunity exists.
3. **Accept the Loss** – Accept losses instead of fighting the market.
4. **Follow the Plan** – Do not change the strategy because of emotions.
5. **Think Long-Term** – Evaluate performance over a series of trades, not a few individual positions.

### 9.3. Core Rules to Remember
1. Only trade BTC.
2. Only choose LONG or SHORT when a suitable opportunity exists.
3. Do not force yourself to hold a position.
4. Never exceed the approved Volume per Entry.
5. Never exceed 3 Entries per Campaign.
6. Never DCA or Buy Back based on emotions.
7. Never trade to recover previous losses.
8. Always define Stop Loss and Maximum Loss before entering.
9. Never use Reserve Capital to rescue positions.
10. Protecting capital is more important than short-term profit.

---

## 10. Pending Parameters & Decisions

The following items must be confirmed before the strategy is considered fully finalized:

1. **Campaign Loss Limit Formula:** Confirm the exact relationship to Balance. The user's wording indicates a Balance-based multiplier/percentage, but whether this means 2% of Balance or another formula has not been confirmed.
2. **Balance Reference:** Define which Balance is used (for example, starting Campaign Balance or current account/equity Balance) and when it is refreshed.
3. **Partial Stop Loss Execution:** Confirm the exact execution method and order type when Campaign Loss Limit is reached.
4. **Remaining Account 1 Position:** The current decision is to keep the remaining 50% open without automatic closure. A separate final exit condition has not been defined.
5. **Other Risk Limits:** Confirm Maximum Drawdown, Daily Loss, Weekly Loss and Cooldown values.
6. **Drawdown Calculation:** Define whether Soft/Hard Drawdown is measured from initial Balance, peak Balance or another reference.
7. **Margin Limit:** Confirm total Margin Limit and allocation per Account.
8. **DCA Price Reference:** Mark Price or 4H candle close.
9. **Campaign Lifecycle:** Define conditions for ending a Campaign and starting a new Campaign.
10. **Risk Monitoring Scope:** Confirm the start/end boundary for accumulating Realized PnL within a Campaign.
