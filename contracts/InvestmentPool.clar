(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-MILESTONE u101)
(define-constant ERR-FUNDS-LOCKED u102)
(define-constant ERR-METRICS-NOT-VERIFIED u103)
(define-constant ERR-NO-APPROVAL u104)
(define-constant ERR-INSUFFICIENT-FUNDS u105)
(define-constant ERR-INVALID-AMOUNT u106)
(define-constant ERR-POOL-PAUSED u107)
(define-constant ERR-MILESTONE-ALREADY-PAID u108)
(define-constant ERR-INVALID-BOND-ID u109)
(define-constant ERR-ORACLE-NOT-AUTHORIZED u110)

(define-data-var pool-paused bool false)
(define-data-var recovery-wallet (optional principal) none)
(define-data-var total-escrowed uint u0)
(define-data-var authority principal tx-sender)

(define-map bond-pools 
  uint 
  { 
    bond-id: uint, 
    escrowed: uint, 
    released: uint, 
    milestones: (list 10 uint),
    status: bool 
  }
)

(define-map milestones 
  { bond-id: uint, milestone-id: uint } 
  { 
    target-metric: uint, 
    released-amount: uint, 
    verified: bool, 
    timestamp: uint 
  }
)

(define-map investor-balances 
  { bond-id: uint, investor: principal } 
  uint
)

(define-read-only (get-pool-status (bond-id uint))
  (map-get? bond-pools bond-id)
)

(define-read-only (get-milestone-status (bond-id uint) (milestone-id uint))
  (map-get? milestones { bond-id: bond-id, milestone-id: milestone-id })
)

(define-read-only (get-investor-balance (bond-id uint) (investor principal))
  (map-default investor-balances { bond-id: bond-id, investor: investor } u0)
)

(define-public (deposit-funds (bond-id uint) (amount uint))
  (begin
    (asserts! (not (var-get pool-paused)) (err ERR-POOL-PAUSED))
    (asserts! (> amount u0) (err ERR-INVALID-AMOUNT))
    (let ((pool (map-get? bond-pools bond-id)))
      (match pool 
        p 
          (begin
            (try! (stx-transfer? amount tx-sender (as-contract tx-sender)))
            (let ((new-escrowed (+ (get escrowed p) amount))
                  (new-balance (+ (get-investor-balance bond-id tx-sender) amount)))
              (map-set bond-pools bond-id 
                { 
                  bond-id: bond-id, 
                  escrowed: new-escrowed, 
                  released: (get released p), 
                  milestones: (get milestones p), 
                  status: (get status p) 
                }
              )
              (map-set investor-balances 
                { bond-id: bond-id, investor: tx-sender } 
                new-balance
              )
              (var-set total-escrowed (+ (var-get total-escrowed) amount))
              (ok new-escrowed)
            )
          )
        (err ERR-INVALID-BOND-ID)
      )
    )
  )
)

(define-public (release-tranche (bond-id uint) (milestone-id uint) (amount uint))
  (let ((pool (map-get? bond-pools bond-id))
        (milestone (map-get? milestones { bond-id: bond-id, milestone-id: milestone-id })))
    (asserts! (not (var-get pool-paused)) (err ERR-POOL-PAUSED))
    (match pool p 
      (begin
        (asserts! (get status p) (err ERR-FUNDS-LOCKED))
        (match milestone m 
          (begin
            (asserts! (get verified m) (err ERR-METRICS-NOT-VERIFIED))
            (asserts! (not (get verified m)) (err ERR-MILESTONE-ALREADY-PAID))
            (asserts! (<= amount (get escrowed p)) (err ERR-INSUFFICIENT-FUNDS))
            (match (var-get recovery-wallet) rw
              (begin
                (as-contract (try! (stx-transfer? amount (as-contract tx-sender) rw)))
                (map-set milestones { bond-id: bond-id, milestone-id: milestone-id }
                  { 
                    target-metric: (get target-metric m), 
                    released-amount: amount, 
                    verified: true, 
                    timestamp: block-height 
                  }
                )
                (map-set bond-pools bond-id 
                  { 
                    bond-id: bond-id, 
                    escrowed: (- (get escrowed p) amount), 
                    released: (+ (get released p) amount), 
                    milestones: (get milestones p), 
                    status: (get status p) 
                  }
                )
                (var-set total-escrowed (- (var-get total-escrowed) amount))
                (print { event: "tranche-released", bond-id: bond-id, amount: amount })
                (ok amount)
              )
              (err ERR-NO-APPROVAL)
            )
          )
          (err ERR-INVALID-MILESTONE)
        )
      )
      (err ERR-INVALID-BOND-ID)
    )
  )
)

(define-public (pause-pool)
  (begin
    (asserts! (is-eq tx-sender (var-get authority)) (err ERR-NOT-AUTHORIZED))
    (var-set pool-paused true)
    (print { event: "pool-paused" })
    (ok true)
  )
)

(define-public (resume-pool)
  (begin
    (asserts! (is-eq tx-sender (var-get authority)) (err ERR-NOT-AUTHORIZED))
    (var-set pool-paused false)
    (print { event: "pool-resumed" })
    (ok true)
  )
)

(define-public (initialize-bond-pool (bond-id uint) (milestones (list 10 uint)))
  (begin
    (asserts! (is-eq tx-sender (var-get authority)) (err ERR-NOT-AUTHORIZED))
    (asserts! (is-none (map-get? bond-pools bond-id)) (err ERR-INVALID-BOND-ID))
    (map-insert bond-pools bond-id 
      { 
        bond-id: bond-id, 
        escrowed: u0, 
        released: u0, 
        milestones: milestones, 
        status: true 
      }
    )
    (ok bond-id)
  )
)

(define-public (set-recovery-wallet (new-wallet principal))
  (begin
    (asserts! (is-eq tx-sender (var-get authority)) (err ERR-NOT-AUTHORIZED))
    (var-set recovery-wallet new-wallet)
    (ok true)
  )
)