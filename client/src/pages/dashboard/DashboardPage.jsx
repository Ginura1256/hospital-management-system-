import { useEffect, useState } from "react";
import { Alert, Box, Skeleton, Stack, Typography } from "@mui/material";
import { useAuth } from "../../auth/AuthContext";
import { ROLE_LABELS } from "../../config/navByRole";
import { can } from "../../config/permissions";
import { dashboardApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import StatCard from "./StatCard";
import RevenueChart from "./RevenueChart";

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

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5">Welcome, {user?.name}</Typography>
        <Typography variant="body2" color="text.secondary">
          {ROLE_LABELS[user?.role] ?? user?.role}
          {summary?.date ? ` · ${summary.date}` : ""}
        </Typography>
      </Box>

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
          : cards.map((card) => <StatCard key={card.label} {...card} />)}
      </Box>

      {!loading && !error && cards.length === 0 && (
        <Alert severity="info">There is nothing to show on your dashboard yet.</Alert>
      )}

      {showsRevenue && <RevenueChart data={revenue} loading={revenueLoading} />}
    </Stack>
  );
}
