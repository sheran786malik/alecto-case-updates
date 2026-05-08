import "./App.css";
import caseDataJson from "./data/case.json";
import tasksDataJson from "./data/tasks.json";
import eventsDataJson from "./data/events.json";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  EyeOff,
  Home,
  MessageSquare,
  Send,
  ShieldCheck,
  User,
} from "lucide-react";
import { generateCustomerUpdates } from "./domain/notificationEngine";

type TaskStatus =
  | "completed"
  | "in_progress"
  | "in_review"
  | "blocked"
  | "not_started";

type Task = {
  id: string;
  title: string;
  description: string;
  category: string;
  status: TaskStatus;
  assigned_to: string;
  blocked_reason?: string;
  enquiries?: {
    total_raised: number;
    resolved: number;
    outstanding: number;
    last_chased: string;
  };
};

type CaseData = {
  case: {
    reference: string;
    status: string;
    current_stage: string;
    target_completion_date: string;
    estimated_exchange_date: string;
  };
  property: {
    address: {
      line_1: string;
      line_2: string;
      city: string;
      county: string;
      postcode: string;
    };
    type: string;
    tenure: string;
    bedrooms: number;
    price: number;
  };
  parties: {
    buyer: {
      name: string;
    };
    buyer_conveyancer: {
      firm: string;
      handler: string;
    };
  };
};

type EventData = {
  id: string;
  case_id: string;
  type: string;
  timestamp: string;
  actor: string;
  payload: Record<string, unknown>;
  description: string;
};

const caseData = caseDataJson as CaseData;
const tasksData = (tasksDataJson as { tasks: Task[] }).tasks;
const eventsData = (eventsDataJson as { events: EventData[] }).events;

const recommendedUpdates = generateCustomerUpdates(
  eventsData,
  caseData.parties.buyer.name
);

const suppressedEvents = eventsData
  .filter((event) => {
    const wasUsed = recommendedUpdates.some((update) =>
      update.sourceEventIds.includes(event.id)
    );

    return !wasUsed;
  })
  .slice(-8)
  .reverse();

function formatAddress(): string {
  const address = caseData.property.address;

  return [
    address.line_1,
    address.line_2,
    address.city,
    address.county,
    address.postcode,
  ]
    .filter(Boolean)
    .join(", ");
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function calculateProgress(): number {
  const completed = tasksData.filter((task) => task.status === "completed");
  return Math.round((completed.length / tasksData.length) * 100);
}

function getBlockedTask(): Task | undefined {
  return tasksData.find((task) => task.status === "blocked");
}

function getEnquirySummary() {
  const task = tasksData.find((task) => task.enquiries);

  return {
    total: task?.enquiries?.total_raised ?? 0,
    resolved: task?.enquiries?.resolved ?? 0,
    outstanding: task?.enquiries?.outstanding ?? 0,
  };
}

function getSuppressionReason(event: EventData): string {
  if (event.type.startsWith("ai.")) {
    return "AI drafting and analysis events are useful internally, but not suitable as direct customer messages.";
  }

  if (event.type === "internal.note") {
    return "Internal notes should stay private and should not be exposed directly to the customer.";
  }

  if (event.type === "task.status_changed") {
    return "Minor task movements are suppressed unless they represent a blocker or meaningful customer milestone.";
  }

  if (event.type.startsWith("communication.")) {
    return "This communication has already happened, so duplicating it as an SMS would create noise.";
  }

  return "This event was not selected because it does not create a useful standalone customer update.";
}

function statusIcon(status: TaskStatus) {
  switch (status) {
    case "completed":
      return <CheckCircle2 size={18} />;
    case "blocked":
      return <AlertCircle size={18} />;
    case "in_progress":
    case "in_review":
      return <Clock size={18} />;
    default:
      return <Clock size={18} />;
  }
}

function priorityClass(priority: "high" | "medium" | "low") {
  switch (priority) {
    case "high":
      return "status blocked";
    case "medium":
      return "status progress";
    case "low":
    default:
      return "status pending";
  }
}

const progress = calculateProgress();
const blockedTask = getBlockedTask();
const enquiries = getEnquirySummary();

function App() {
  return (
    <main className="app-shell">
      <section className="hero">
        <div>
          <p className="eyebrow">Milestone Text Update Engine</p>
          <h1>Clear, jargon-free updates for conveyancing customers</h1>
          <p className="hero-text">
            This prototype processes the event log, identifies meaningful
            milestones, groups noisy activity, suppresses internal updates, and
            generates customer-ready text messages.
          </p>
        </div>

        <div className="hero-card">
          <span>Customer updates generated</span>
          <strong>{recommendedUpdates.length}</strong>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <p>{progress}% of legal tasks completed</p>
        </div>
      </section>

      <section className="grid overview-grid">
        <article className="card">
          <Home className="card-icon" />
          <span className="label">Property</span>
          <h2>{formatAddress()}</h2>
          <p>
            {caseData.property.bedrooms} bed{" "}
            {caseData.property.type.replaceAll("_", " ")} ·{" "}
            {caseData.property.tenure}
          </p>
        </article>

        <article className="card">
          <User className="card-icon" />
          <span className="label">Customer</span>
          <h2>{caseData.parties.buyer.name}</h2>
          <p>Case reference: {caseData.case.reference}</p>
        </article>

        <article className="card highlight">
          <AlertCircle className="card-icon" />
          <span className="label">Current blocker</span>
          <h2>{blockedTask?.title ?? "No active blocker"}</h2>
          <p>
            {blockedTask?.blocked_reason ??
              "The case is progressing without a recorded blocker."}
          </p>
        </article>

        <article className="card">
          <Bell className="card-icon" />
          <span className="label">Enquiries</span>
          <h2>
            {enquiries.resolved}/{enquiries.total} resolved
          </h2>
          <p>{enquiries.outstanding} still outstanding before exchange.</p>
        </article>
      </section>

      <section className="two-column">
        <article className="panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Recommended texts</p>
              <h2>Messages the system would send</h2>
            </div>
            <Send />
          </div>

          <div className="event-feed">
            {recommendedUpdates.map((update) => (
              <div className="notification-card send-card" key={update.id}>
                <div className="notification-topline">
                  <span className="status completed">
                    <Send size={16} />
                    Send
                  </span>

                  <span className={priorityClass(update.priority)}>
                    {update.priority} priority
                  </span>
                </div>

                <p className="sms-message">{update.message}</p>

                <div className="decision-meta">
                  <strong>{update.title}</strong>
                  <span>{update.reason}</span>
                  <small>
                    Category: {update.category} · Source events:{" "}
                    {update.sourceEventIds.join(", ")} ·{" "}
                    {formatDate(update.timestamp)}
                  </small>
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Suppressed noise</p>
              <h2>Events the system would not text</h2>
            </div>
            <EyeOff />
          </div>

          <div className="event-feed">
            {suppressedEvents.map((event) => (
              <div className="notification-card suppress-card" key={event.id}>
                <div className="notification-topline">
                  <span className="status pending">
                    <EyeOff size={16} />
                    Do not send
                  </span>

                  <span className="status pending">suppressed</span>
                </div>

                <h3>{event.type.replaceAll(".", " ")}</h3>
                <p>{event.description}</p>

                <div className="decision-meta">
                  <strong>Why suppressed</strong>
                  <span>{getSuppressionReason(event)}</span>
                  <small>
                    Source: {event.id} · {formatDate(event.timestamp)}
                  </small>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="two-column">
        <article className="panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Decision rules</p>
              <h2>How the notification engine works</h2>
            </div>
            <ShieldCheck />
          </div>

          <div className="rule-list">
            <div className="rule-item">
              <CheckCircle2 />
              <div>
                <strong>Identify customer-relevant milestones</strong>
                <p>
                  Milestones, enquiry replies, blockers and meaningful legal
                  progress become customer updates.
                </p>
              </div>
            </div>

            <div className="rule-item">
              <MessageSquare />
              <div>
                <strong>Translate legal events into plain English</strong>
                <p>
                  Messages explain what happened, why it matters and what
                  happens next without exposing raw legal jargon.
                </p>
              </div>
            </div>

            <div className="rule-item">
              <Bell />
              <div>
                <strong>Group noisy updates</strong>
                <p>
                  Search result events are grouped so the customer does not
                  receive several small texts for related activity.
                </p>
              </div>
            </div>

            <div className="rule-item">
              <EyeOff />
              <div>
                <strong>Suppress internal noise</strong>
                <p>
                  Internal notes, AI drafting events and minor task changes are
                  kept out of the customer notification stream.
                </p>
              </div>
            </div>
          </div>
        </article>

        <article className="panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Case context</p>
              <h2>Current customer position</h2>
            </div>
            <MessageSquare />
          </div>

          <p className="plain-summary">
            Sarah’s purchase is in the pre-exchange stage. Searches, mortgage
            offer review, title review and contract pack review are complete.
            The main delay is two outstanding enquiries: Japanese knotweed
            documentation and building regulations evidence for the loft
            conversion.
          </p>

          <div className="info-row">
            <strong>Estimated exchange</strong>
            <span>{formatDate(caseData.case.estimated_exchange_date)}</span>
          </div>

          <div className="info-row">
            <strong>Target completion</strong>
            <span>{formatDate(caseData.case.target_completion_date)}</span>
          </div>

          <div className="info-row">
            <strong>Conveyancer</strong>
            <span>
              {caseData.parties.buyer_conveyancer.handler},{" "}
              {caseData.parties.buyer_conveyancer.firm}
            </span>
          </div>
        </article>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Underlying task state</p>
            <h2>Legal work feeding the notification engine</h2>
          </div>
          <Clock />
        </div>

        <div className="task-list">
          {tasksData.map((task) => (
            <div className="task-item" key={task.id}>
              <div className={`status ${task.status.replaceAll("_", "-")}`}>
                {statusIcon(task.status)}
                {task.status.replaceAll("_", " ")}
              </div>

              <div>
                <strong>{task.title}</strong>
                <p>{task.description}</p>

                {task.blocked_reason && (
                  <p>
                    <strong>Blocked reason:</strong> {task.blocked_reason}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

export default App;