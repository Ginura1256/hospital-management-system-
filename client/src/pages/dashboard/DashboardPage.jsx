import { useEffect, useState } from "react";
import { Alert, Box, Skeleton, Stack, Typography } from "@mui/material";
import { useAuth } from "../../auth/AuthContext";
import { ROLE_LABELS } from "../../config/navByRole";
import { can } from "../../config/permissions";
import { dashboardApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import StatCard from "./StatCard";
import RevenueChart from "./RevenueChart";
import QuickActions from "./QuickActions";
import { QUEUES } from "./roleQueues";
import { linkForCard } from "./cardLinks";
import { canOpen } from "../../config/routeAccess";

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [revenue, setRevenue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [revenueLoading, setRevenueLoading] = useState(false);
  const [error, setError] = useState("");

  // Only two roles may ask for the revenue series, and asking without the role
  // would redirect to login on the 403. The matrix decides whether to call.
  const showsRevenue = can(user?.role, "dashboard", "revenue");

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError("");
      try {
        const data = await dashboardApi.summary();
        if (!cancelled) setSummary(data);
      } catch (err) {
        if (!cancelled) setError(apiMessage(err, "Could not load the dashboard"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!showsRevenue) return undefined;
    let cancelled = false;

    (async () => {
      setRevenueLoading(true);
      try {
        const data = await dashboardApi.revenue7Days();
        if (!cancelled) setRevenue(data);
      } catch {
        // The cards are the page; a missing chart should not empty it.
        if (!cancelled) setRevenue(null);
      } finally {
        if (!cancelled) setRevenueLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [showsRevenue]);

  const cards = summary?.cards || [];
  const queues = QUEUES[user?.role] || [];

  // A card links to the list behind its number only if this role can open
  // that page; otherwise it stays a plain number.
  const cardLink = (key) => {
    const to = linkForCard(key);
    return to && canOpen(user?.role, to) ? to : undefined;
  };

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: "column", md: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", md: "center" }}
        spacing={2}
      >
        <Box>
          <Typography variant="h5">Welcome, {user?.name}</Typography>
          <Typography variant="body2" color="text.secondary">
            {ROLE_LABELS[user?.role] ?? user?.role}
            {summary?.date ? ` · ${summary.date}` : ""}
          </Typography>
        </Box>
        <QuickActions role={user?.role} />
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, 1fr)",
            md: "repeat(4, 1fr)",
          },
        }}
      >
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} variant="rounded" height={110} />
            ))
          : cards.map((card) => <StatCard key={card.key || card.label} {...card} to={cardLink(card.key)} />)}
      </Box>

      {!loading && !error && cards.length === 0 && (
        <Alert severity="info">There is nothing to show on your dashboard yet.</Alert>
      )}

      {/* The work queues: what this role should do next. Each loads on its
          own, so a slow or failed list never holds up the others. */}
      {queues.length > 0 && (
        <Box
          sx={{
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "1fr", lg: `repeat(${Math.min(queues.length, 2)}, 1fr)` },
          }}
        >
          {queues.map((Queue, i) => (
            <Queue key={i} />
          ))}
        </Box>
      )}

      {showsRevenue && <RevenueChart data={revenue} loading={revenueLoading} />}
    </Stack>
  );
}
