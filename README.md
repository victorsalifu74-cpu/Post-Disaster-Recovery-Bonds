# 🌪️ Post-Disaster Recovery Bonds

Welcome to an innovative Web3 solution for accelerating community recovery after natural disasters! This project tokenizes recovery bonds on the Stacks blockchain using Clarity smart contracts. Investors can purchase tokenized bonds, with returns dynamically tied to verifiable community rebuilding metrics like infrastructure restoration, economic revival, and population resettlement. This solves real-world problems like slow disaster funding, lack of transparency in aid distribution, and misaligned incentives by enabling fast, blockchain-secured investments that reward successful rebuilding efforts.

## ✨ Features
🔗 Tokenized bonds for easy investment and trading  
📊 Returns calculated based on real-world metrics (e.g., % of homes rebuilt, economic activity levels)  
🌍 Oracle integration for tamper-proof metric verification  
💰 Automated payouts to investors upon milestone achievements  
🛡️ Governance for community input on fund allocation  
📈 Transparent tracking of recovery progress on-chain  
🚫 Fraud prevention through immutable records and multi-signature approvals  
🔄 Secondary market for bond trading  

## 🛠 How It Works
This project leverages 8 Clarity smart contracts to create a secure, decentralized system for disaster recovery financing. Here's a high-level overview:

### Core Smart Contracts
1. **BondIssuance.clar**: Handles the creation and issuance of tokenized recovery bonds. Defines bond parameters like total supply, maturity date, and initial price.  
2. **RecoveryToken.clar**: Implements a SIP-10 fungible token standard for the bonds, allowing minting, transferring, and burning of tokens.  
3. **MetricsOracle.clar**: Integrates with external oracles to feed in verified rebuilding metrics (e.g., via Chainlink or Stacks oracles). Stores metrics immutably on-chain.  
4. **InvestmentPool.clar**: Manages a pooled escrow for investor funds, releasing them in tranches based on verified milestones.  
5. **PayoutCalculator.clar**: Computes investor returns using formulas tied to metrics (e.g., return = base_rate * (achieved_metrics / target_metrics)). Distributes STX or tokens automatically.  
6. **GovernanceDAO.clar**: Enables token holders to vote on key decisions, like updating metrics thresholds or approving fund disbursements.  
7. **EventVerifier.clar**: Confirms disaster events through multi-oracle consensus to prevent false claims and trigger bond activation.  
8. **ReportingDashboard.clar**: Provides read-only functions to query bond status, metrics history, and investor balances for transparency.

### For Investors
- Purchase bonds by calling `buy-bonds` in BondIssuance.clar with STX payment.  
- Track progress via `get-metrics` in MetricsOracle.clar.  
- Receive automated payouts from PayoutCalculator.clar when metrics hit targets (e.g., 80% infrastructure rebuilt yields 10% ROI).  
- Trade tokens on secondary markets using RecoveryToken.clar functions.

### For Communities/Aid Organizations
- Register a disaster event via EventVerifier.clar with proof (e.g., oracle-signed data).  
- Propose rebuilding plans and metrics through GovernanceDAO.clar.  
- Access funds from InvestmentPool.clar upon oracle-verified milestones.  
- Update progress by submitting data to MetricsOracle.clar for validation.

### For Verifiers/Oracles
- Submit metric data using `submit-metric` in MetricsOracle.clar (requires authorized oracle principals).  
- Query historical data with `get-recovery-report` in ReportingDashboard.clar to audit transparency.

That's it! Deploy these contracts on Stacks, integrate oracles for real-world data, and launch a dApp frontend for user-friendly interactions. This system ensures funds flow efficiently to where they're needed most, incentivizing rapid recovery while providing investors with impact-driven returns.