// Challenges.js: eco challenge management (CRUD)
// admins can create new challenges, edit existing ones, or delete them
// challenges are location-based and support different types (transport, food, energy, etc.)

import React, { useState, useEffect } from "react";
import {
  Box,
  Container,
  Paper,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Grid,
  CircularProgress,
  Alert,
  Switch,
  FormControlLabel,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import {
  getAllChallenges,
  createChallenge,
  updateChallenge,
  deleteChallenge,
} from "../services/api";

// default values when creating a new challenge
const defaultChallenge = {
  title: "",
  description: "",
  challenge_type: "transport",
  difficulty: "easy",
  tokens_reward: 50,
  points_reward: 100,
  location_name: "",
  latitude: "",
  longitude: "",
  city: "Dubai",
  start_date: "",
  end_date: "",
  is_active: true,
};

const Challenges = () => {
  const [challenges, setChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [currentChallenge, setCurrentChallenge] = useState({
    ...defaultChallenge,
  });

  useEffect(() => {
    fetchChallenges();
  }, []);

  const fetchChallenges = async () => {
    try {
      setLoading(true);
      setError("");
      const response = await getAllChallenges();
      setChallenges(response.data?.challenges || []);
    } catch (err) {
      setError("Failed to load challenges.");
      console.error("Error fetching challenges:", err);
    } finally {
      setLoading(false);
    }
  };

  // opens dialog in create mode (null) or edit mode (with existing challenge data)
  const handleOpenDialog = (challenge = null) => {
    setSaveError("");
    if (challenge) {
      setCurrentChallenge({
        ...challenge,
        start_date: challenge.start_date
          ? challenge.start_date.split("T")[0]
          : "",
        end_date: challenge.end_date ? challenge.end_date.split("T")[0] : "",
      });
      setEditMode(true);
    } else {
      setCurrentChallenge({ ...defaultChallenge });
      setEditMode(false);
    }
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!currentChallenge.title || !currentChallenge.description) {
      setSaveError("Title and description are required.");
      return;
    }

    try {
      setSaveError("");
      const payload = {
        title: currentChallenge.title,
        description: currentChallenge.description,
        challenge_type: currentChallenge.challenge_type,
        difficulty: currentChallenge.difficulty,
        tokens_reward: parseInt(currentChallenge.tokens_reward) || 50,
        points_reward: parseInt(currentChallenge.points_reward) || 100,
        location_name: currentChallenge.location_name || null,
        latitude: currentChallenge.latitude || null,
        longitude: currentChallenge.longitude || null,
        city: currentChallenge.city || null,
        start_date: currentChallenge.start_date || null,
        end_date: currentChallenge.end_date || null,
      };

      if (editMode) {
        payload.is_active = currentChallenge.is_active;
        await updateChallenge(currentChallenge.challenge_id, payload);
      } else {
        await createChallenge(payload);
      }
      setDialogOpen(false);
      fetchChallenges();
    } catch (err) {
      setSaveError(err.response?.data?.message || "Failed to save challenge.");
      console.error("Error saving challenge:", err);
    }
  };

  const handleDelete = async (challengeId) => {
    if (window.confirm("Are you sure you want to delete this challenge?")) {
      try {
        await deleteChallenge(challengeId);
        fetchChallenges();
      } catch (err) {
        console.error("Error deleting challenge:", err);
      }
    }
  };

  const handleChange = (field, value) => {
    setCurrentChallenge({ ...currentChallenge, [field]: value });
  };

  if (loading) {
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
      <Box
        display="flex"
        justifyContent="space-between"
        alignItems="center"
        sx={{ mb: 3 }}
      >
        <Typography variant="h4" sx={{ fontWeight: "bold" }}>
          Challenge Management
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
        >
          Create Challenge
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow sx={{ backgroundColor: "#f5f5f5" }}>
              <TableCell>
                <strong>ID</strong>
              </TableCell>
              <TableCell>
                <strong>Title</strong>
              </TableCell>
              <TableCell>
                <strong>Type</strong>
              </TableCell>
              <TableCell>
                <strong>Difficulty</strong>
              </TableCell>
              <TableCell>
                <strong>Location</strong>
              </TableCell>
              <TableCell>
                <strong>Rewards</strong>
              </TableCell>
              <TableCell>
                <strong>Participants</strong>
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
            {challenges.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align="center">
                  <Typography color="textSecondary" sx={{ py: 3 }}>
                    No challenges found. Create one to get started.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              challenges.map((challenge) => (
                <TableRow key={challenge.challenge_id} hover>
                  <TableCell>{challenge.challenge_id}</TableCell>
                  <TableCell>{challenge.title}</TableCell>
                  <TableCell>
                    <Chip label={challenge.challenge_type} size="small" />
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={challenge.difficulty}
                      color={
                        challenge.difficulty === "easy"
                          ? "success"
                          : challenge.difficulty === "medium"
                            ? "warning"
                            : "error"
                      }
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    {challenge.location_name || challenge.city || "N/A"}
                  </TableCell>
                  <TableCell>
                    {challenge.tokens_reward} tokens, {challenge.points_reward}{" "}
                    pts
                  </TableCell>
                  <TableCell>{challenge.participant_count || 0}</TableCell>
                  <TableCell>
                    <Chip
                      label={challenge.is_active ? "Active" : "Inactive"}
                      color={challenge.is_active ? "success" : "default"}
                      size="small"
                    />
                  </TableCell>
                  <TableCell align="center">
                    <Button
                      size="small"
                      startIcon={<EditIcon />}
                      onClick={() => handleOpenDialog(challenge)}
                    >
                      Edit
                    </Button>
                    <Button
                      size="small"
                      color="error"
                      startIcon={<DeleteIcon />}
                      onClick={() => handleDelete(challenge.challenge_id)}
                    >
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Create/Edit Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          {editMode ? "Edit Challenge" : "Create New Challenge"}
        </DialogTitle>
        <DialogContent>
          {saveError && (
            <Alert severity="error" sx={{ mt: 1, mb: 1 }}>
              {saveError}
            </Alert>
          )}
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                required
                label="Title"
                value={currentChallenge.title}
                onChange={(e) => handleChange("title", e.target.value)}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                required
                multiline
                rows={3}
                label="Description"
                value={currentChallenge.description}
                onChange={(e) => handleChange("description", e.target.value)}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                select
                fullWidth
                label="Type"
                value={currentChallenge.challenge_type}
                onChange={(e) => handleChange("challenge_type", e.target.value)}
              >
                <MenuItem value="transport">Transport</MenuItem>
                <MenuItem value="food">Food</MenuItem>
                <MenuItem value="energy">Energy</MenuItem>
                <MenuItem value="waste">Waste</MenuItem>
                <MenuItem value="cleanup">Cleanup</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={6}>
              <TextField
                select
                fullWidth
                label="Difficulty"
                value={currentChallenge.difficulty}
                onChange={(e) => handleChange("difficulty", e.target.value)}
              >
                <MenuItem value="easy">Easy</MenuItem>
                <MenuItem value="medium">Medium</MenuItem>
                <MenuItem value="hard">Hard</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                type="number"
                label="Tokens Reward"
                value={currentChallenge.tokens_reward}
                onChange={(e) =>
                  handleChange("tokens_reward", parseInt(e.target.value) || 0)
                }
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                type="number"
                label="Points Reward"
                value={currentChallenge.points_reward}
                onChange={(e) =>
                  handleChange("points_reward", parseInt(e.target.value) || 0)
                }
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Location Name"
                value={currentChallenge.location_name}
                onChange={(e) => handleChange("location_name", e.target.value)}
              />
            </Grid>
            <Grid item xs={4}>
              <TextField
                fullWidth
                label="Latitude"
                value={currentChallenge.latitude}
                onChange={(e) => handleChange("latitude", e.target.value)}
              />
            </Grid>
            <Grid item xs={4}>
              <TextField
                fullWidth
                label="Longitude"
                value={currentChallenge.longitude}
                onChange={(e) => handleChange("longitude", e.target.value)}
              />
            </Grid>
            <Grid item xs={4}>
              <TextField
                select
                fullWidth
                label="City"
                value={currentChallenge.city}
                onChange={(e) => handleChange("city", e.target.value)}
              >
                <MenuItem value="Dubai">Dubai</MenuItem>
                <MenuItem value="Abu Dhabi">Abu Dhabi</MenuItem>
                <MenuItem value="Sharjah">Sharjah</MenuItem>
                <MenuItem value="Ajman">Ajman</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                type="date"
                label="Start Date"
                value={currentChallenge.start_date}
                onChange={(e) => handleChange("start_date", e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                type="date"
                label="End Date"
                value={currentChallenge.end_date}
                onChange={(e) => handleChange("end_date", e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            {editMode && (
              <Grid item xs={12}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={currentChallenge.is_active}
                      onChange={(e) =>
                        handleChange("is_active", e.target.checked)
                      }
                    />
                  }
                  label="Active"
                />
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave}>
            {editMode ? "Update" : "Create"}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default Challenges;
