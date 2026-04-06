// Users.js: user management page
// admins can search, view details, suspend or ban users from here
// supports pagination and shows account status with color-coded chips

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
  TextField,
  Button,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  TablePagination,
  Alert,
} from "@mui/material";
import MenuItem from "@mui/material/MenuItem";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityIcon from "@mui/icons-material/Visibility";
import BlockIcon from "@mui/icons-material/Block";
import PauseCircleIcon from "@mui/icons-material/PauseCircle";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import {
  getAllUsers,
  searchUsers,
  banUser,
  suspendUser,
  unbanUser,
  getUserDetails,
} from "../services/api";

const Users = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [banDialogOpen, setBanDialogOpen] = useState(false);
  const [banReason, setBanReason] = useState("");
  const [banUserId, setBanUserId] = useState(null);
  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");
  const [suspendUserId, setSuspendUserId] = useState(null);
  const [suspendDays, setSuspendDays] = useState(7);
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [totalUsers, setTotalUsers] = useState(0);

  const fetchUsers = React.useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const response = await getAllUsers(page + 1, rowsPerPage);
      setUsers(response.data?.users || []);
      setTotalUsers(response.data?.pagination?.total || 0);
    } catch (err) {
      setError("Failed to load users.");
      console.error("Error fetching users:", err);
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      fetchUsers();
      return;
    }
    try {
      setLoading(true);
      setError("");
      const response = await searchUsers(searchQuery);
      setUsers(response.data?.users || []);
      setTotalUsers(response.data?.total || 0);
    } catch (err) {
      setError("Search failed.");
      console.error("Error searching users:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetails = async (userId) => {
    try {
      const response = await getUserDetails(userId);
      setSelectedUser(response.data);
      setDetailsOpen(true);
    } catch (err) {
      console.error("Error fetching user details:", err);
    }
  };

  const handleBanClick = (userId) => {
    setBanUserId(userId);
    setBanReason("");
    setBanDialogOpen(true);
  };

  const handleBanConfirm = async () => {
    if (!banReason.trim()) return;
    try {
      await banUser(banUserId, banReason);
      setBanDialogOpen(false);
      setBanUserId(null);
      setBanReason("");
      fetchUsers();
    } catch (err) {
      console.error("Error banning user:", err);
    }
  };

  const handleSuspendClick = (userId) => {
    setSuspendUserId(userId);
    setSuspendReason("");
    setSuspendDays(7);
    setSuspendDialogOpen(true);
  };

  const handleSuspendConfirm = async () => {
    if (!suspendReason.trim()) return;
    try {
      await suspendUser(suspendUserId, suspendReason, suspendDays);
      setSuspendDialogOpen(false);
      setSuspendUserId(null);
      setSuspendReason("");
      fetchUsers();
    } catch (err) {
      console.error("Error suspending user:", err);
    }
  };

  const handleUnbanUser = async (userId) => {
    try {
      await unbanUser(userId);
      fetchUsers();
    } catch (err) {
      console.error("Error unbanning user:", err);
    }
  };

  if (loading && users.length === 0) {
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
        User Management
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Paper sx={{ p: 2, mb: 3 }}>
        <Box display="flex" gap={2}>
          <TextField
            fullWidth
            placeholder="Search by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          />
          <Button
            variant="contained"
            startIcon={<SearchIcon />}
            onClick={handleSearch}
          >
            Search
          </Button>
          {searchQuery && (
            <Button
              variant="outlined"
              onClick={() => {
                setSearchQuery("");
                setPage(0);
                fetchUsers();
              }}
            >
              Clear
            </Button>
          )}
        </Box>
      </Paper>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow sx={{ backgroundColor: "#f5f5f5" }}>
              <TableCell>
                <strong>ID</strong>
              </TableCell>
              <TableCell>
                <strong>Name</strong>
              </TableCell>
              <TableCell>
                <strong>Email</strong>
              </TableCell>
              <TableCell>
                <strong>City</strong>
              </TableCell>
              <TableCell>
                <strong>Eco Tokens</strong>
              </TableCell>
              <TableCell>
                <strong>Carbon Saved</strong>
              </TableCell>
              <TableCell>
                <strong>Status</strong>
              </TableCell>
              <TableCell align="center">
                <strong>Actions</strong>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <Typography color="textSecondary" sx={{ py: 3 }}>
                    No users found.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              users.map((user) => (
                <TableRow key={user.user_id} hover>
                  <TableCell>{user.user_id}</TableCell>
                  <TableCell>{user.name || "N/A"}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>{user.city || "N/A"}</TableCell>
                  <TableCell>{user.eco_tokens || 0}</TableCell>
                  <TableCell>{user.carbon_saved_total || 0} kg</TableCell>
                  <TableCell>
                    <Chip
                      label={user.account_status || "active"}
                      color={
                        user.account_status === "banned"
                          ? "error"
                          : user.account_status === "suspended"
                            ? "warning"
                            : user.account_status === "flagged"
                              ? "info"
                              : "success"
                      }
                      size="small"
                    />
                  </TableCell>
                  <TableCell align="center">
                    <IconButton
                      size="small"
                      color="primary"
                      onClick={() => handleViewDetails(user.user_id)}
                      title="View Details"
                    >
                      <VisibilityIcon />
                    </IconButton>
                    {user.account_status === "active" ||
                    user.account_status === "flagged" ? (
                      <>
                        <IconButton
                          size="small"
                          color="warning"
                          onClick={() => handleSuspendClick(user.user_id)}
                          title="Suspend User"
                        >
                          <PauseCircleIcon />
                        </IconButton>
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => handleBanClick(user.user_id)}
                          title="Ban User"
                        >
                          <BlockIcon />
                        </IconButton>
                      </>
                    ) : (
                      <IconButton
                        size="small"
                        color="success"
                        onClick={() => handleUnbanUser(user.user_id)}
                        title="Restore User"
                      >
                        <CheckCircleIcon />
                      </IconButton>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <TablePagination
          rowsPerPageOptions={[10, 20, 50]}
          component="div"
          count={totalUsers}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={(e, newPage) => setPage(newPage)}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
        />
      </TableContainer>

      <Dialog
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>User Details</DialogTitle>
        <DialogContent>
          {selectedUser && (
            <Box sx={{ mt: 1 }}>
              <Typography sx={{ mb: 1 }}>
                <strong>Name:</strong> {selectedUser.name || "N/A"}
              </Typography>
              <Typography sx={{ mb: 1 }}>
                <strong>Email:</strong> {selectedUser.email}
              </Typography>
              <Typography sx={{ mb: 1 }}>
                <strong>City:</strong> {selectedUser.city || "N/A"}
              </Typography>
              <Typography sx={{ mb: 1 }}>
                <strong>Age:</strong> {selectedUser.age || "N/A"}
              </Typography>
              <Typography sx={{ mb: 1 }}>
                <strong>Diet:</strong>{" "}
                {selectedUser.dietary_preference || "N/A"}
              </Typography>
              <Typography sx={{ mb: 1 }}>
                <strong>Eco Tokens:</strong> {selectedUser.eco_tokens || 0}
              </Typography>
              <Typography sx={{ mb: 1 }}>
                <strong>Total Points:</strong> {selectedUser.total_points || 0}
              </Typography>
              <Typography sx={{ mb: 1 }}>
                <strong>Carbon Saved:</strong>{" "}
                {selectedUser.carbon_saved_total || 0} kg
              </Typography>
              <Typography sx={{ mb: 1 }}>
                <strong>Current Streak:</strong>{" "}
                {selectedUser.current_streak || 0} days
              </Typography>
              <Typography sx={{ mb: 1 }}>
                <strong>Longest Streak:</strong>{" "}
                {selectedUser.longest_streak || 0} days
              </Typography>
              <Typography sx={{ mb: 1 }}>
                <strong>Status:</strong>{" "}
                {selectedUser.account_status || "active"}
              </Typography>
              <Typography sx={{ mb: 1 }}>
                <strong>Joined:</strong>{" "}
                {selectedUser.created_at
                  ? new Date(selectedUser.created_at).toLocaleDateString()
                  : "N/A"}
              </Typography>
              <Typography sx={{ mb: 1 }}>
                <strong>Last Login:</strong>{" "}
                {selectedUser.last_login
                  ? new Date(selectedUser.last_login).toLocaleDateString()
                  : "Never"}
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailsOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={banDialogOpen}
        onClose={() => setBanDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Ban User (Permanent)</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2, mt: 1 }}>
            This will permanently ban the user. They will not be able to log in
            or use the app.
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={3}
            label="Ban Reason"
            value={banReason}
            onChange={(e) => setBanReason(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBanDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleBanConfirm}
            disabled={!banReason.trim()}
          >
            Ban Permanently
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={suspendDialogOpen}
        onClose={() => setSuspendDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Suspend User (Temporary)</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2, mt: 1 }}>
            The user will be temporarily blocked for the selected duration.
          </Typography>
          <TextField
            select
            fullWidth
            label="Suspension Duration"
            value={suspendDays}
            onChange={(e) => setSuspendDays(parseInt(e.target.value))}
            sx={{ mb: 2 }}
          >
            <MenuItem value={1}>1 Day</MenuItem>
            <MenuItem value={3}>3 Days</MenuItem>
            <MenuItem value={7}>7 Days</MenuItem>
            <MenuItem value={14}>14 Days</MenuItem>
            <MenuItem value={30}>30 Days</MenuItem>
            <MenuItem value={90}>90 Days</MenuItem>
          </TextField>
          <TextField
            fullWidth
            multiline
            rows={3}
            label="Suspension Reason"
            value={suspendReason}
            onChange={(e) => setSuspendReason(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSuspendDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="warning"
            onClick={handleSuspendConfirm}
            disabled={!suspendReason.trim()}
          >
            Suspend for {suspendDays} Days
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default Users;
