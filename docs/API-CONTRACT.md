# PulseFlow — API Contract v0.1

Base URL: `http://127.0.0.1:3000` (dev) · `https://api.pulseflow.internal` (prod)

All requests require `Authorization: Bearer <token>` except `/health`.
All responses use `application/json`.
All timestamps are UTC ISO-8601.
All IDs are UUID v4.

## Endpoints

### Auth
| Method | Path | Role | Description |
|---|---|---|---|
| GET | /auth/me | any | Current staff member from JWT |
| POST | /auth/signout | any | Signal sign-out (client must discard token) |

### Patients
| Method | Path | Role | Description |
|---|---|---|---|
| GET | /patients/search?q= | reception, doctor, laboratory | Search — facility-scoped |
| GET | /patients/:id | reception, doctor, laboratory | Patient summary |
| POST | /patients/:id/checkin-token | reception | Issue 90s check-in token (WP4) |

### Appointments
| Method | Path | Role | Description |
|---|---|---|---|
| GET | /appointments/slots | reception, doctor | Available slots |
| POST | /appointments | reception | Book slot (transaction-safe) |
| GET | /appointments/today | reception, doctor, operations | Today's list |
| PATCH | /appointments/:id/checkin | reception | Redeem check-in token |

### Queue (PulseQueue)
| Method | Path | Role | Description |
|---|---|---|---|
| GET | /queue | laboratory, doctor, operations | Priority-sorted queue |
| GET | /queue/active | laboratory | Active bench sample |
| POST | /queue/claim-next | laboratory | Transaction-safe claim |
| PATCH | /queue/:id/priority | doctor | Change priority (reason + version required) |
| PATCH | /queue/:id/acknowledge | laboratory | Acknowledge order |
| GET | /queue/events | laboratory, doctor | SSE stream for queue updates |

### Reports (PulseVault)
| Method | Path | Role | Description |
|---|---|---|---|
| GET | /reports/:id | doctor, laboratory, patient_assisted | Report (enforces release state) |
| GET | /reports/:id/download | doctor, laboratory, patient_assisted | Temporary authorized PDF URL |
| POST | /reports/:id/release | laboratory | Explicitly release a verified report |
| POST | /reports/:id/review | patient_assisted, doctor | Request clinician review |

### Operations (PulseOps)
| Method | Path | Role | Description |
|---|---|---|---|
| GET | /operations/aggregate | operations | Facility counts — no PHI |
| GET | /operations/handoffs | operations | Overdue handoffs (opaque tokens) |
| GET | /operations/audit | operations | Audit log — no PHI |

## Standard error envelope

```json
{
  "code": "FORBIDDEN",
  "message": "Your role does not have access to this resource",
  "correlationId": "uuid"
}
```

## Pagination

All list endpoints use keyset pagination:
- Request: `?limit=50&cursor=<opaque>`
- Response: `{ "items": [...], "nextCursor": "<opaque> | null" }`
