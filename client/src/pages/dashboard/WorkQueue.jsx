import { useCallback, useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  Divider,
  List,
  Skeleton,
  Stack,
} from "@mui/material";
import EmptyState from "../../components/EmptyState";
import { apiMessage } from "../../api/client";

// Loads one queue. `fetch` returns the items to show. `reload` is handed to
// rows so an action (check in, collect) can refresh the list it changed.
export function useQueue(fetch) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setItems(await fetch());
    } catch (err) {
      setError(apiMessage(err, "Could not load this list"));
      setItems([]);
    } finally {
      setLoading(false);
    }
    // fetch is defined inline by each queue; its inputs are fixed for the
    // life of the dashboard, so loading once is correct.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { items, loading, error, reload };
}

// The frame every queue shares: title, the rows, and the three states that
// are not rows. A failed load says so and offers a retry; it never shows the
// empty message, which would claim "nothing to do" when nobody checked.
export default function WorkQueue({ title, subheader, queue, emptyText, viewAllTo, viewAllLabel = "View all", children }) {
  const { items, loading, error, reload } = queue;

  return (
    <Card variant="outlined" sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <CardHeader
        title={title}
        subheader={subheader}
        titleTypographyProps={{ variant: "subtitle1", fontWeight: 600 }}
        subheaderTypographyProps={{ variant: "caption" }}
        action={
          viewAllTo && (
            <Button size="small" component={RouterLink} to={viewAllTo}>
              {viewAllLabel}
            </Button>
          )
        }
        sx={{ pb: 1 }}
      />
      <Divider />
      <CardContent sx={{ p: 0, flex: 1, "&:last-child": { pb: 0 } }}>
        {loading && (
          <Stack spacing={1} sx={{ p: 2 }}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} variant="rounded" height={36} />
            ))}
          </Stack>
        )}

        {!loading && error && (
          <Alert
            severity="error"
            sx={{ m: 2 }}
            action={
              <Button color="inherit" size="small" onClick={reload}>
                Try again
              </Button>
            }
          >
            {error}
          </Alert>
        )}

        {!loading && !error && items.length === 0 && <EmptyState title={emptyText} compact />}

        {!loading && !error && items.length > 0 && (
          <List dense disablePadding>
            {children(items, reload)}
          </List>
        )}
      </CardContent>
    </Card>
  );
}
