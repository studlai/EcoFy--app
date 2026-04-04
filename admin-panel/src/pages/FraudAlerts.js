import React, { useState, useEffect } from "react";
import {
  Box,
  Container,
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  CircularProgress,
  Grid,
  Alert,
  Tabs,
  Tab,
} from "@mui/material";
import WarningIcon from "@mui/icons-material/Warning";
import SecurityIcon from "@mui/icons-material/Security";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import {
  getFraudAlerts,
  resolveFraudAlert,
  getFraudStatistics,
} from "../services/api";
import StatCard from "../components/StatCard";

const FraudAlerts = () => {
  const [alerts, setAlerts] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [resolution, setResolution] = useState("");
  const [userAction, setUserAction] = useState("none");
  const [notes, setNotes] = useState("");
  const [suspensionDays, setSuspensionDays] = useState(7);
  const [statusFilter, setStatusFilter] = useState("");

  const fetchData = React.useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const [alertsData, statsData] = await Promise.allSettled([
        getFraudAlerts(statusFilter),
        getFraudStatistics(),
      ]);

      if (alertsData.status === "fulfilled") {
        setAlerts(alertsData.value.data?.alerts || []);
      }
      if (statsData.status === "fulfilled") {
        setStats(statsData.value.data || null);
      }
    } catch (err) {
      setError("Failed to load fraud data.");
      console.error("Error fetching fraud data:", err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleResolve = async () => {
    if (!resolution) return;
    try {
      await resolveFraudAlert(
        selectedAlert.alert_id,
        resolution,
        notes,
        userAction,
        suspensionDays,
      );
      setDialogOpen(false);
      setSelectedAlert(null);
      setResolution("");
      setUserAction("none");
      setNotes("");
      fetchData();
    } catch (err) {
      console.error("Error resolving alert:", err);
    }
  };

  const getSeverityColor = (severity) => {
    const colors = {
      low: "info",
      medium: "warning",
      high: "error",
      critical: "error",
    };
    return colors[severity] || "default";
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: "warning",
      investigating: "info",
      resolved: "success",
      false_positive: "default",
    };
    return colors[status] || "default";
  };

  // Compute stat values from by_status array
  const getStatByStatus = (statusName) => {
    if (!stats?.by_status) return 0;
    const found = stats.by_status.find((s) => s.status === statusName);
    return found ? found.count : 0;
  };

  if (loading && alerts.length === 0) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight="80vh"
      >
        <CircularProgress size={60} />
      </Box>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" gutterBottom sx={{ mb: 3, fontWeight: "bold" }}>
        Fraud Detection
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Alerts"
            value={stats?.total_alerts || 0}
            color="#f59e0b"
            icon={WarningIcon}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Pending Review"
            value={getStatByStatus("pending")}
            color="#ef4444"
            icon={ErrorIcon}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Resolved"
            value={getStatByStatus("resolved")}
            color="#22c55e"
            icon={CheckCircleIcon}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="False Positives"
            value={getStatByStatus("false_positive")}
            color="#3b82f6"
            icon={SecurityIcon}
          />
        </Grid>
      </Grid>

      {/* Status Filter Tabs */}
      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={statusFilter}
          onChange={(e, val) => setStatusFilter(val)}
          indicatorColor="primary"
          textColor="primary"
        >
          <Tab label="All" value="" />
          <Tab label="Pending" value="pending" />
          <Tab label="Investigating" value="investigating" />
          <Tab label="Resolved" value="resolved" />
          <Tab label="False Positive" value="false_positive" />
        </Tabs>
      </Paper>

      {/* Alerts Table */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow sx={{ backgroundColor: "#f5f5f5" }}>
              <TableCell>
                <strong>Alert ID</strong>
              </TableCell>
              <TableCell>
                <strong>User</strong>
              </TableCell>
              <TableCell>
                <strong>Type</strong>
              </TableCell>
              <TableCell>
                <strong>Severity</strong>
              </TableCell>
              <TableCell>
                <strong>Description</strong>
              </TableCell>
              <TableCell>
                <strong>Confidence</strong>
              </TableCell>
              <TableCell>
                <strong>Status</strong>
              </TableCell>
              <TableCell>
                <strong>Created</strong>
              </TableCell>
              <TableCell align="center">
                <strong>Actions</strong>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {alerts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align="center">
                  <Typography color="textSecondary" sx={{ py: 3 }}>
                    No fraud alerts found.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              alerts.map((alert) => (
                <TableRow key={alert.alert_id} hover>
                  <TableCell>{alert.alert_id}</TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {alert.user_name || `User #${alert.user_id}`}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      {alert.user_email}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip label={alert.alert_type} size="small" />
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={alert.severity}
                      color={getSeverityColor(alert.severity)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell sx={{ maxWidth: 250 }}>
                    <Typography variant="body2" noWrap>
                      {alert.description}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {alert.ml_confidence != null
                      ? `${(alert.ml_confidence * 100).toFixed(0)}%`
                      : "N/A"}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={alert.status}
                      color={getStatusColor(alert.status)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    {new Date(alert.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell align="center">
                    {(alert.status === "pending" ||
                      alert.status === "investigating") && (
                      <Button
                        size="small"
                        variant="contained"
                        onClick={() => {
                          setSelectedAlert(alert);
                          setResolution("");
                          setUserAction("none");
                          setNotes("");
                          setDialogOpen(true);
                        }}
                      >
                        Review
                      </Button>
                    )}
                    {alert.reviewed_by_name && (
                      <Typography variant="caption" display="block">
                        by {alert.reviewed_by_name}
                      </Typography>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Resolution Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Resolve Fraud Alert</DialogTitle>
        <DialogContent>
          {selectedAlert && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="body2" gutterBottom>
                <strong>Alert ID:</strong> {selectedAlert.alert_id}
              </Typography>
              <Typography variant="body2" gutterBottom>
                <strong>User:</strong>{" "}
                {selectedAlert.user_name || `User #${selectedAlert.user_id}`}
              </Typography>
              <Typography variant="body2" gutterBottom>
                <strong>Type:</strong> {selectedAlert.alert_type}
              </Typography>
              <Typography variant="body2" gutterBottom>
                <strong>Severity:</strong> {selectedAlert.severity}
              </Typography>
              <Typography variant="body2" gutterBottom sx={{ mb: 3 }}>
                <strong>Description:</strong> {selectedAlert.description}
              </Typography>

              <TextField
                select
                fullWidth
                label="Resolution"
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                sx={{ mb: 2 }}
              >
                <MenuItem value="confirmed_fraud">Confirmed Fraud</MenuItem>
                <MenuItem value="false_positive">False Positive</MenuItem>
                <MenuItem value="under_investigation">
                  Needs Further Investigation
                </MenuItem>
              </TextField>

              <TextField
                select
                fullWidth
                label="User Action"
                value={userAction}
                onChange={(e) => setUserAction(e.target.value)}
                sx={{ mb: 2 }}
              >
                <MenuItem value="none">No Action</MenuItem>
                <MenuItem value="warn">Issue Warning</MenuItem>
                <MenuItem value="suspend">Suspend Account (Temporary)</MenuItem>
                <MenuItem value="ban">Ban User (Permanent)</MenuItem>
              </TextField>

              {userAction === "suspend" && (
                <TextField
                  select
                  fullWidth
                  label="Suspension Duration"
                  value={suspensionDays}
                  onChange={(e) => setSuspensionDays(parseInt(e.target.value))}
                  sx={{ mb: 2 }}
                >
                  <MenuItem value={1}>1 Day</MenuItem>
                  <MenuItem value={3}>3 Days</MenuItem>
                  <MenuItem value={7}>7 Days</MenuItem>
                  <MenuItem value={14}>14 Days</MenuItem>
                  <MenuItem value={30}>30 Days</MenuItem>
                  <MenuItem value={90}>90 Days</MenuItem>
                </TextField>
              )}

              <TextField
                fullWidth
                multiline
                rows={4}
                label="Notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleResolve}
            disabled={!resolution}
          >
            Resolve
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default FraudAlerts;
