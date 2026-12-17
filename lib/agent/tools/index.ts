import type { BusinessContext, ServiceContext } from "@/lib/agent/prompt";
import { createKnowledgeTools } from "@/lib/agent/tools/knowledge";
import { createBookingTools } from "@/lib/agent/tools/booking";
import { createHandoffTools } from "@/lib/agent/tools/handoff";

export function createReceptionistTools(params: {
  business: BusinessContext;
  services: ServiceContext[];
  conversationId: string;
}) {
  return {
    ...createKnowledgeTools(params.business.id),
    ...createBookingTools(params),
    ...createHandoffTools({
      business: params.business,
      conversationId: params.conversationId,
    }),
  };
}
