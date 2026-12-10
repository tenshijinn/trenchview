import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getTokenNews, getTracking } from "@/lib/tracking.functions";

/** Tracked-wallet holdings and coin news for the charted tokens; loads only while enabled (Tyranno Trenches, Tokens). */
export function useTracking(enabled: boolean, userId: string | undefined, a: string | undefined, b: string | undefined) {
  const loadTracking = useServerFn(getTracking), loadNews = useServerFn(getTokenNews);
  const client = useQueryClient();
  const tokens = [a, b].filter((id): id is string => !!id);
  const tracking = useQuery({
    queryKey: ["tracking", userId ?? null, tokens],
    queryFn: () => loadTracking({ data: { tokens } }),
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
  const news = useQuery({
    queryKey: ["token-news", tokens],
    queryFn: () => loadNews({ data: { tokens } }),
    enabled: enabled && tokens.length > 0,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
  return { tracking, news, refresh: () => client.invalidateQueries({ queryKey: ["tracking"] }) };
}
