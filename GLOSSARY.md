# Support Desk Lite

A single-organization support desk where customers submit tickets and support staff handle them with AI assistance.

## Language

**Demo Mode**:
A deployment mode for exploring role-appropriate workflows with fictional business data. Business changes and live AI execution are unavailable.

**Customer**:
A user who submits tickets and follows their progress, with access limited to their own tickets and public conversation.
_Avoid_: Client

**Agent**:
A support user responsible for handling tickets assigned to them.
_Avoid_: AI Agent

**Admin**:
A support user with access to all tickets, authority to assign or reassign them to **Agents**, and responsibility for managing knowledge and AI Assistant settings. An Admin can view the Agent directory in **Demo Mode** and manage Agent accounts in full-business mode, including creating Active Agents with initial credentials.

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
A user whose account status blocks sign-in and access to protected business functions. A managed Disabled Agent is ineligible for automatic and manual assignment. When an Active managed Agent is disabled, every assigned non-Closed ticket is released; legacy assignments to an Agent that was already Disabled remain available for the existing Admin handoff controls.

**AI Suggestion**:
A proposed category, priority, or summary derived from a ticket's subject and original problem description, or a reply based on that input and supported by applicable Public Knowledge. Suggestions are distinct from the ticket's official fields and sent messages.

**Provider Configuration**:
A saved choice of model and connection settings for AI Analysis or Vector Processing. A provider can have multiple configurations.

**Default Provider Configuration**:
The Provider Configuration an Admin explicitly selects for use in one AI Assistant function. A function can have at most one default.

**Manual Confirmation**:
A support user's explicit submission of an official category or priority, including an unchanged value, which protects that individual field from subsequent AI changes.

**Knowledge Article**:
A managed piece of support knowledge with a title and body, assigned to one Knowledge Category and designated as Public Knowledge or Internal Knowledge.

**Knowledge Category**:
A grouping used to organize Knowledge Articles for support staff, distinct from a ticket's issue category.

**Working Draft**:
Unpublished article content being prepared by Admin, which may coexist with currently Published Content.

**Published Content**:
The currently released content of a Knowledge Article, available for reading by authorized support staff.

**Public Knowledge**:
Knowledge approved for customer-facing reply suggestions and potential future customer reading. The designation alone does not grant Customer or anonymous access.

**Internal Knowledge**:
Knowledge intended only for authorized support staff, excluded from customer-facing reply generation.

**Insufficient Knowledge**:
A normal AI reply outcome indicating that the available Public Knowledge does not support an answer, leaving support staff to handle the ticket through normal business channels.
_Avoid_: Waiting for Knowledge, Analysis Failure
