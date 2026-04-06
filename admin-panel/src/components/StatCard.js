// StatCard.js: reusable card component for displaying stats on dashboard
// shows a title, value, optional trend indicator, and an icon

import React from "react";
import { Card, CardContent, Typography, Box } from "@mui/material";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";

const StatCard = ({
  title,
  value,
  trend,
  trendValue,
  color = "#1976d2",
  icon: Icon,
}) => {
  return (
    <Card sx={{ height: "100%", position: "relative", overflow: "visible" }}>
      <CardContent>
        <Box
          display="flex"
          justifyContent="space-between"
          alignItems="flex-start"
        >
          <Box flex={1}>
            <Typography color="textSecondary" gutterBottom variant="overline">
              {title}
            </Typography>
            <Typography
              variant="h4"
              component="div"
              sx={{ mt: 1, fontWeight: "bold" }}
            >
              {value}
            </Typography>
            {trend && (
              <Box display="flex" alignItems="center" mt={1}>
                {trend === "up" ? (
                  <TrendingUpIcon
                    sx={{ color: "success.main", fontSize: 20 }}
                  />
                ) : (
                  <TrendingDownIcon
                    sx={{ color: "error.main", fontSize: 20 }}
                  />
                )}
                <Typography
                  variant="body2"
                  sx={{
                    ml: 0.5,
                    color: trend === "up" ? "success.main" : "error.main",
                    fontWeight: "medium",
                  }}
                >
                  {trendValue}
                </Typography>
              </Box>
            )}
          </Box>
          {Icon && (
            <Box
              sx={{
                backgroundColor: color,
                borderRadius: "12px",
                p: 1.5,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon sx={{ color: "white", fontSize: 28 }} />
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
};

export default StatCard;
