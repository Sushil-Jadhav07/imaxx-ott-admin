/** What a user watched, on all their profiles (GET /admin/users/{id}/watch-history). Read only. */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Table, Td, Th, THead, Tr } from "@/ui";
import { api, fmtDateTime, useStaff } from "@/lib/client";
import { fmtDuration } from "@/lib/rules";
import { PAGE_SIZE, Pager, QueryState } from "@/components/list";

const LIMIT = PAGE_SIZE;
const episodeText = (e) => `S${e.seasonNumber} E${e.episodeNumber} · ${e.title}`;

export function WatchHistory({ userId }) {
  const { can } = useStaff(); const [page, setPage] = useState(1);
  // Under ["user", id] so it is read again after an action on this user.
  const q = useQuery({ queryKey: ["user", userId, "watch-history", page], queryFn: () => api.users.watchHistory(userId, { page, limit: LIMIT }), placeholderData: keepPreviousData });
  const items = q.data?.items ?? [];
  return (
    <QueryState query={q} isEmpty={!items.length} empty={{ title: page > 1 ? "Nothing on this page" : "Nothing watched yet" }}>
      <Table caption="Watch history" tableClassName="min-w-[40rem]">
        <THead><Th>Title</Th><Th>Profile</Th><Th>Watched</Th><Th>Last watched</Th></THead>
        <tbody>
          {items.map((w) => (
            <Tr key={`${w.profile.id}-${w.title.id}-${w.episode?.id ?? ""}`}>
              <Td>
                <p className="font-medium">{can("content.view") ? <Link to={`/content/${w.title.id}`} className="text-amber-ink hover:underline">{w.title.title}</Link> : w.title.title}</p>
                <p className="text-xs text-dim">{w.episode ? episodeText(w.episode) : w.title.type}</p>
              </Td>
              <Td className="text-muted">{w.profile.name}</Td>
              <Td className="whitespace-nowrap text-muted">
                {fmtDuration(w.positionSeconds)} of {fmtDuration(w.durationSeconds)}
                {w.completed && <Badge tone="ok" className="ml-2">finished</Badge>}
              </Td>
              <Td className="whitespace-nowrap text-muted">{fmtDateTime(w.watchedAt)}</Td>
            </Tr>
          ))}
        </tbody>
        <Pager page={page} limit={LIMIT} total={q.data?.total} onPage={setPage} />
      </Table>
    </QueryState>
  );
}
