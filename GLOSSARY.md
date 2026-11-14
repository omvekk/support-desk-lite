# Support Desk Lite

A single-organization support desk where customers submit tickets and support staff handle them with AI assistance.

## Language

**Customer**:
A user who submits tickets and follows their progress, with access limited to their own tickets and public conversation.
_Avoid_: Client

**Agent**:
A support user responsible for handling tickets assigned to them.
_Avoid_: AI Agent

**Admin**:
A support user with access to all tickets and authority to assign or reassign them to Agents.

**Public Reply**:
A ticket message visible to the ticket's Customer and the support staff authorized to access that ticket.
_Avoid_: External Note

**Internal Note**:
A ticket message visible only to support staff authorized to access that ticket.
_Avoid_: Private Reply

**Assignee**:
The Agent currently responsible for a ticket; a ticket without an Assignee is unassigned.
_Avoid_: Owner

**Ticket Event**:
A historical record of a ticket's creation, assignment change, or state change. Assignment events are internal to authorized support staff; Customers may see creation and state-change events for their own tickets.

**Resolved**:
A ticket state indicating that support considers the issue solved, while the Customer may still reply or confirm resolution.
_Avoid_: Closed

**Closed**:
The terminal, read-only ticket state reached when its Customer confirms resolution.
_Avoid_: Resolved

**Disabled User**:
A preset user who is not permitted to log in or access protected business functions; a Disabled Agent is also ineligible for assignment.

**AI Suggestion**:
A proposed category, priority, summary, or reply derived from a ticket's subject and original problem description, distinct from the ticket's official fields and sent messages.

**Manual Confirmation**:
A support user's explicit submission of an official category or priority, including an unchanged value, which protects that individual field from subsequent AI changes.
