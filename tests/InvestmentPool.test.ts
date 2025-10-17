import { describe, it, expect, beforeEach } from "vitest";
import { stringUtf8CV, uintCV, principalCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_MILESTONE = 101;
const ERR_FUNDS_LOCKED = 102;
const ERR_METRICS_NOT_VERIFIED = 103;
const ERR_NO_APPROVAL = 104;
const ERR_INSUFFICIENT_FUNDS = 105;
const ERR_INVALID_AMOUNT = 106;
const ERR_POOL_PAUSED = 107;
const ERR_MILESTONE_ALREADY_PAID = 108;
const ERR_INVALID_BOND_ID = 109;

interface BondPool {
  bondId: number;
  escrowed: number;
  released: number;
  milestones: number[];
  status: boolean;
}

interface Milestone {
  targetMetric: number;
  releasedAmount: number;
  verified: boolean;
  timestamp: number;
}

interface InvestorBalance {
  bondId: number;
  investor: string;
  balance: number;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class InvestmentPoolMock {
  state: {
    poolPaused: boolean;
    recoveryWallet: string;
    totalEscrowed: number;
    authority: string;
    bondPools: Map<number, BondPool>;
    milestones: Map<string, Milestone>;
    investorBalances: Map<string, number>;
    stxTransfers: Array<{ amount: number; from: string; to: string }>;
  } = {
    poolPaused: false,
    recoveryWallet: "SP2J6ZY48GV1EZ5V1F5G3R69PC2HC3T6WKX54MBR",
    totalEscrowed: 0,
    authority: "ST1TEST",
    bondPools: new Map(),
    milestones: new Map(),
    investorBalances: new Map(),
    stxTransfers: [],
  };

  caller: string = "ST1TEST";
  blockHeight: number = 0;

  reset() {
    this.state = {
      poolPaused: false,
      recoveryWallet: "SP2J6ZY48GV1EZ5V1F5G3R69PC2HC3T6WKX54MBR",
      totalEscrowed: 0,
      authority: "ST1TEST",
      bondPools: new Map(),
      milestones: new Map(),
      investorBalances: new Map(),
      stxTransfers: [],
    };
    this.caller = "ST1TEST";
    this.blockHeight = 0;
  }

  getPoolStatus(bondId: number): BondPool | null {
    return this.state.bondPools.get(bondId) || null;
  }

  getMilestoneStatus(bondId: number, milestoneId: number): Milestone | null {
    return this.state.milestones.get(`${bondId}-${milestoneId}`) || null;
  }

  getInvestorBalance(bondId: number, investor: string): number {
    return this.state.investorBalances.get(`${bondId}-${investor}`) || 0;
  }

  depositFunds(bondId: number, amount: number): Result<number> {
    if (this.state.poolPaused) return { ok: false, value: ERR_POOL_PAUSED };
    if (amount <= 0) return { ok: false, value: ERR_INVALID_AMOUNT };
    const pool = this.state.bondPools.get(bondId);
    if (!pool) return { ok: false, value: ERR_INVALID_BOND_ID };

    this.state.stxTransfers.push({ amount, from: this.caller, to: "contract" });
    const newEscrowed = pool.escrowed + amount;
    const newBalance = this.getInvestorBalance(bondId, this.caller) + amount;
    
    this.state.bondPools.set(bondId, { ...pool, escrowed: newEscrowed });
    this.state.investorBalances.set(`${bondId}-${this.caller}`, newBalance);
    this.state.totalEscrowed += amount;
    return { ok: true, value: newEscrowed };
  }

  releaseTranche(bondId: number, milestoneId: number, amount: number): Result<number> {
    if (this.state.poolPaused) return { ok: false, value: ERR_POOL_PAUSED };
    const pool = this.state.bondPools.get(bondId);
    const milestoneKey = `${bondId}-${milestoneId}`;
    const milestone = this.state.milestones.get(milestoneKey);

    if (!pool || !pool.status) return { ok: false, value: ERR_FUNDS_LOCKED };
    if (!milestone) return { ok: false, value: ERR_INVALID_MILESTONE };
    if (!milestone.verified) return { ok: false, value: ERR_METRICS_NOT_VERIFIED };
    if (milestone.releasedAmount > 0) return { ok: false, value: ERR_MILESTONE_ALREADY_PAID };
    if (amount > pool.escrowed) return { ok: false, value: ERR_INSUFFICIENT_FUNDS };

    this.state.stxTransfers.push({ amount, from: "contract", to: this.state.recoveryWallet });
    this.state.milestones.set(milestoneKey, { 
      ...milestone, 
      releasedAmount: amount, 
      verified: true, 
      timestamp: this.blockHeight 
    });
    this.state.bondPools.set(bondId, { 
      ...pool, 
      escrowed: pool.escrowed - amount, 
      released: pool.released + amount 
    });
    this.state.totalEscrowed -= amount;
    return { ok: true, value: amount };
  }

  initializeBondPool(bondId: number, milestones: number[]): Result<number> {
    if (this.caller !== this.state.authority) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (this.state.bondPools.has(bondId)) return { ok: false, value: ERR_INVALID_BOND_ID };
    
    this.state.bondPools.set(bondId, {
      bondId,
      escrowed: 0,
      released: 0,
      milestones,
      status: true
    });
    return { ok: true, value: bondId };
  }

  pausePool(): Result<boolean> {
    if (this.caller !== this.state.authority) return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.poolPaused = true;
    return { ok: true, value: true };
  }
}

describe("InvestmentPool", () => {
  let contract: InvestmentPoolMock;

  beforeEach(() => {
    contract = new InvestmentPoolMock();
    contract.reset();
  });

  it("deposits funds successfully", () => {
    contract.initializeBondPool(1, [100, 200, 300]);
    const result = contract.depositFunds(1, 1000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(1000);
    expect(contract.state.totalEscrowed).toBe(1000);
    expect(contract.getInvestorBalance(1, "ST1TEST")).toBe(1000);
  });

  it("releases tranche after verification", () => {
    contract.initializeBondPool(1, [100]);
    contract.depositFunds(1, 1000);
    contract.state.milestones.set("1-0", { targetMetric: 100, releasedAmount: 0, verified: true, timestamp: 0 });
    const result = contract.releaseTranche(1, 0, 500);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(500);
    expect(contract.state.totalEscrowed).toBe(500);
  });

  it("rejects deposit when paused", () => {
    contract.initializeBondPool(1, [100]);
    contract.pausePool();
    const result = contract.depositFunds(1, 1000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_POOL_PAUSED);
  });

  it("initializes bond pool successfully", () => {
    const result = contract.initializeBondPool(1, [100, 200]);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(1);
    const pool = contract.getPoolStatus(1);
    expect(pool?.milestones).toEqual([100, 200]);
  });

  it("rejects initialization by unauthorized", () => {
    contract.caller = "ST2FAKE";
    const result = contract.initializeBondPool(1, [100]);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("rejects duplicate bond pool", () => {
    contract.initializeBondPool(1, [100]);
    const result = contract.initializeBondPool(1, [200]);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_BOND_ID);
  });

  it("tracks STX transfers", () => {
    contract.initializeBondPool(1, [100]);
    contract.depositFunds(1, 1000);
    expect(contract.state.stxTransfers.length).toBe(1);
    expect(contract.state.stxTransfers[0].amount).toBe(1000);
  });

  it("handles multiple deposits", () => {
    contract.initializeBondPool(1, [100]);
    contract.depositFunds(1, 1000);
    contract.depositFunds(1, 2000);
    expect(contract.getInvestorBalance(1, "ST1TEST")).toBe(3000);
    expect(contract.state.totalEscrowed).toBe(3000);
  });

  it("validates Clarity types", () => {
    const bondId = uintCV(1);
    const amount = uintCV(1000);
    expect(bondId.value.toString()).toBe("1");
    expect(amount.value.toString()).toBe("1000");
  });
});