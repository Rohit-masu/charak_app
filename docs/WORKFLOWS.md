# Workflows

**Document status:** Provisional. WF-03, WF-04 and WF-09 are built. No other states, approvals or transitions may be assumed beyond the working answers in [REQUIREMENTS.md](REQUIREMENTS.md#answers-taken-from-the-earlier-plan).

## Workflow template

- **Workflow ID and name**
- **Related requirements**
- **Actors**
- **Trigger and preconditions**
- **Steps**
- **States and transitions** (from, action, to, who, conditions)
- **Effects on other modules** (stock, bill, delivery, target, report)
- **Exceptions and cancellations**
- **History to keep**
- **Open questions**
- **Status**

## Workflow register

| ID | Workflow | Requirement | What is known | Main open questions |
|---|---|---|---|---|
| WF-01 | Employee onboarding and deactivation | ADMIN-001, AUTH-001 | Admin manages employees and roles | Q-AUTH-02, Q-AUTH-04 |
| WF-02 | TL authorisation and team assignment | TL-001 | Admin delegates TL permissions and authorised data | Q-ACT-06, Q-TEAM-01, Q-TEAM-02 |
| WF-03 | Doctor record and assignment | DOC-001 | MRs have assigned doctors | Q-DOC-01, Q-DOC-02, Q-DOC-04 |
| WF-04 | Doctor visit | VISIT-001 | MR manages visits; TL manages visits of the team | Q-VISIT-01, Q-VISIT-03, Q-VISIT-05 |
| WF-05 | Task | TASK-001 | TL and MR manage tasks | Q-TASK-01, Q-TASK-02 |
| WF-06 | Target and achievement | TARGET-001 | TL manages targets and team performance | Q-TARGET-01, Q-TARGET-02, Q-TARGET-03 |
| WF-07 | Order | ORDER-001 | MR manages orders | Q-ORDER-01 to Q-ORDER-06 |
| WF-08 | Bill | BILL-001 | Bills are managed in the application | Q-BILL-01 to Q-BILL-05 |
| WF-09 | Stock entry and adjustment | INV-001 | Admin manages inventory | Q-INV-01 to Q-INV-05 |
| WF-10 | Stock distribution | STOCK-001 | Stock is distributed | Q-STOCK-01 |
| WF-11 | Sample stock | STOCK-001 | Sample stock is managed | Q-STOCK-02, Q-STOCK-03, Q-STOCK-04 |
| WF-12 | Delivery | DELIVERY-001 | Assigned, handover confirmed, status updated | Q-DELIVERY-01 to Q-DELIVERY-08 |
| WF-13 | Offer or scheme | OFFER-001 | Offers and schemes are managed | Q-OFFER-01, Q-OFFER-02, Q-OFFER-03 |

Detailed workflow sections will be added below as they are provided.

## Detailed workflows

### WF-03 Doctor record and assignment

- **Requirements:** DOC-002, DOC-003
- **Actors:** MR, Admin, TL
- **States:** Waiting, approved, rejected

| From | Action | To | Who |
|---|---|---|---|
| (new) | Add with 4 photos and consent | Waiting | MR |
| Waiting | Edit | Waiting | Assigned MR, Admin |
| Waiting | Approve | Approved | Admin |
| Waiting | Reject with reason | Rejected | Admin |
| Rejected | Correct | Waiting | Assigned MR |
| Approved | Edit | Approved | Admin, TL of the assigned MR |
| Any | Change MR | Same | Admin |

- **History:** Every change with person and time.
- **Open questions:** Q-DOC-04 (who sees visits made before a doctor moved), Q-DOC-05 (duplicates)

### WF-04 Doctor visit

- **Requirements:** VISIT-002
- **Steps:** Assigned MR opens an approved doctor and checks in with location. TL and Admin view.
- **States:** None; a check-in is final.
- **Open questions:** Q-STOCK-03 (samples), whether attendance (start and end of day) is wanted

### WF-09 Stock entry and adjustment

- **Requirements:** INV-002, INV-003
- **Actors:** Users with `stock.manage`
- **Steps:** Receive a batch with its quantity. Later, add or remove quantity with a reason.
- **States:** A batch has no stored status. Expired, expiring and empty follow from its date and quantity.
- **Exceptions:** Removing more than is available is refused. A repeated request is applied once.
- **History:** Every change with batch, quantity, reason, person and time.
- **Open questions:** Q-INV-04 (returns and damaged stock beyond an adjustment)

Other workflows: PENDING CLIENT CONFIRMATION
