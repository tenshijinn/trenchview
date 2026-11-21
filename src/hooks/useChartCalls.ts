import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listChartCalls } from "@/lib/community.functions";
import { getXStatus } from "@/lib/x.functions";

export function useChartCalls(userId: string | undefined, a: string | undefined, b: string | undefined, community: boolean) {
  const list = useServerFn(listChartCalls);
  const status = useServerFn(getXStatus);
  const calls = useInfiniteQuery({ queryKey: ["chart-calls", userId, a, b, community], initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => list({ data: { a: a ?? "", b: b ?? "", community, ...(pageParam ? { before: pageParam } : {}) } }),
    getNextPageParam: page => page.next, enabled: Boolean(userId && a && b), staleTime: 60_000 });
  const account = useQuery({ queryKey: ["x-account", userId], queryFn: () => status(), enabled: Boolean(userId), staleTime: 300_000, retry: false });
  return { calls, account, entries: calls.data?.pages.flatMap(p => p.calls) ?? [], followed: calls.data?.pages[0]?.followed ?? [] };
}