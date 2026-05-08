export type EventData = {
    id: string;
    type: string;
    timestamp: string;
    actor: string;
    payload: Record<string, unknown>;
    description: string;
  };

  export type CustomerUpdate = {
    id: string;
    sourceEventIds: string[];
    send: boolean;
    priority: "high" | "medium" | "low";
    category: string;
    title: string;
    message: string;
    reason: string;
    timestamp: string;
  };

  
  const NEVER_SEND = ["internal.note"];

  function isAiNoise(event: EventData) {
    return event.type.startsWith("ai.");
  }

  function daysBetween(a: string, b: string) {
    const diff = new Date(b).getTime() - new Date(a).getTime();
    return Math.abs(diff / (1000 * 60 * 60 * 24));
  }

  function firstName(fullName: string) {
    return fullName.split(" ")[0] || "there";
  }

  export function generateCustomerUpdates(
    events: EventData[],
    customerName: string
  ): CustomerUpdate[] {
    const name = firstName(customerName);
    const updates: CustomerUpdate[] = [];
    const sorted = [...events].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    let lastChaseSentAt: string | null = null;
    const searchResultsBuffer: EventData[] = []

  for (const event of sorted) {
    if (NEVER_SEND.includes(event.type) || isAiNoise(event)) {
      continue;
    }

    if (event.type === "milestone.reached") {
        const label = event.payload.label as string | undefined;
  
        updates.push({
          id: `update-${event.id}`,
          sourceEventIds: [event.id],
          send: true,
          priority: "high",
          category: "Milestone",
          title: label ?? "Milestone reached",
          timestamp: event.timestamp,
          reason:
            "Milestones represent meaningful progress and should be sent to the customer.",
          message: `Hi ${name}, good news — ${label ?? "your case has reached an important milestone"}. We’ll keep progressing the remaining legal work and update you when the next key step is complete.`,
        });
  
        continue;
      }
  
      if (event.type === "enquiry.raised") {
        const count = event.payload.enquiry_count as number | undefined;
  
        updates.push({
          id: `update-${event.id}`,
          sourceEventIds: [event.id],
          send: true,
          priority: "high",
          category: "Enquiries",
          title: "Enquiries sent",
          timestamp: event.timestamp,
          reason:
            "Enquiries are a major customer-facing stage before exchange.",
          message: `Hi ${name}, we’ve sent ${count ?? "the"} enquiries to the seller’s solicitor. These are questions we need answered before it is safe to move towards exchange of contracts.`,
        });
  
        continue;
      }
  
      if (event.type === "enquiry.reply_received") {
        const outstanding = event.payload.outstanding as number | undefined;
  
        updates.push({
          id: `update-${event.id}`,
          sourceEventIds: [event.id],
          send: true,
          priority: "high",
          category: "Enquiry progress",
          title: "Enquiry replies received",
          timestamp: event.timestamp,
          reason:
            "Replies to enquiries directly affect whether the case can move towards exchange.",
          message: `Hi ${name}, we’ve received more replies from the seller’s solicitor. ${outstanding ?? "Some"} ${outstanding === 1 ? "item remains" : "items remain"} outstanding before we can move closer to exchange.`,
        });
  
        continue;
      }
  
      if (event.type === "enquiry.chased") {
        if (lastChaseSentAt && daysBetween(lastChaseSentAt, event.timestamp) < 7) {
          continue;
        }
  
        lastChaseSentAt = event.timestamp;
  
        const outstanding = event.payload.outstanding_count as number | undefined;
  
        updates.push({
          id: `update-${event.id}`,
          sourceEventIds: [event.id],
          send: true,
          priority: "medium",
          category: "Chase update",
          title: "Seller’s solicitor chased",
          timestamp: event.timestamp,
          reason:
            "Chase updates reassure the customer, but are throttled to avoid over-notifying.",
          message: `Hi ${name}, we’ve chased the seller’s solicitor for the remaining replies${outstanding ? ` — ${outstanding} item${outstanding === 1 ? "" : "s"} still need attention` : ""}. We’ll update you when they respond.`,
        });
  
        continue;
      }
  
      if (event.type === "search.result_received") {
        searchResultsBuffer.push(event);
        continue;
      }
  
      if (event.type === "task.status_changed") {
        const toStatus = event.payload.to_status as string | undefined;
        const taskTitle = event.payload.task_title as string | undefined;
  
        if (toStatus === "blocked") {
          updates.push({
            id: `update-${event.id}`,
            sourceEventIds: [event.id],
            send: true,
            priority: "high",
            category: "Blocker",
            title: "Case blocker",
            timestamp: event.timestamp,
            reason:
              "Blocked tasks can affect timelines, so the customer should be told clearly.",
            message: `Hi ${name}, there is currently a blocker on your case: ${taskTitle}. This means we need more information before that step can progress.`,
          });
        }
  
        continue;
      }
    }
  
    if (searchResultsBuffer.length > 0) {
      const lastSearch = searchResultsBuffer[searchResultsBuffer.length - 1];
  
      updates.push({
        id: "update-grouped-search-results",
        sourceEventIds: searchResultsBuffer.map((event) => event.id),
        send: true,
        priority: "medium",
        category: "Grouped update",
        title: "Search results received",
        timestamp: lastSearch.timestamp,
        reason:
          "Search results are grouped into one update so the customer is informed without receiving several small messages.",
        message: `Hi ${name}, your property search results have now been coming back. We’ll review them as part of the legal checks and let you know if anything needs your attention.`,
      });
    }
  
    return updates.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }