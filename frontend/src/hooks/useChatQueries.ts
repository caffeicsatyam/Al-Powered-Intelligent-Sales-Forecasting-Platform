import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import { chatKeys } from "../lib/queryKeys";
import type { ChatAskRequest, ChatSessionDetail } from "../types/sales";

export function useChatSessionsQuery(enabled = true) {
  return useQuery({
    queryKey: chatKeys.sessions(),
    queryFn: () => api.listChatSessions(30),
    enabled,
  });
}

export function useChatSessionDetailQuery(sessionId: number | null, enabled = true) {
  return useQuery({
    queryKey: chatKeys.sessionDetail(sessionId),
    queryFn: () => api.getChatSession(sessionId as number),
    enabled: enabled && sessionId !== null,
  });
}

export function useAskAnalystMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ChatAskRequest) => api.askAnalyst(payload),
    onSuccess: async (data) => {
      queryClient.setQueryData<ChatSessionDetail>(
        chatKeys.sessionDetail(data.session.id),
        (prev) => {
          const priorMessages = prev?.messages ?? [];
          return {
            session: data.session,
            messages: [
              ...priorMessages,
              data.user_message,
              data.assistant_message,
            ],
          };
        }
      );
      await queryClient.invalidateQueries({ queryKey: chatKeys.sessions() });
    },
  });
}

export function useDeleteChatSessionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sessionId: number) => api.deleteChatSession(sessionId),
    onSuccess: async (_data, sessionId) => {
      queryClient.removeQueries({
        queryKey: chatKeys.sessionDetail(sessionId),
      });
      await queryClient.invalidateQueries({ queryKey: chatKeys.sessions() });
    },
  });
}
