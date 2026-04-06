// WeeklyChartScreen.js
// detailed weekly carbon chart view with line and bar charts
// shows last 7 days of carbon data with summary stats (total, avg, best/worst day)
// uses react native chart kit for the visualizations
// navigated to from the dashboard when user taps the weekly summary

import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LineChart, BarChart } from "react-native-chart-kit";
import { SCREEN_WIDTH } from "../utils/responsive";

const WeeklyChartScreen = ({ route, navigation }) => {
  const { data } = route.params || { data: [] };

  const getZoneColor = (score) => {
    if (score <= 10) return "#4CAF50";
    if (score <= 20) return "#FFC107";
    return "#F44336";
  };

  // only show last 7 days, format dates for the x-axis labels
  const chartData = data.slice(-7).map((day) => ({
    date: new Date(day.date).toLocaleDateString("en-US", { weekday: "short" }),
    value: day.total_carbon,
    color: getZoneColor(day.total_carbon),
  }));

  const lineChartData = {
    labels: chartData.map((d) => d.date),
    datasets: [
      {
        data: chartData.map((d) => d.value),
        color: (opacity = 1) => `rgba(76, 175, 80, ${opacity})`,
        strokeWidth: 3,
      },
    ],
  };

  const barChartData = {
    labels: chartData.map((d) => d.date),
    datasets: [
      {
        data: chartData.map((d) => d.value),
      },
    ],
  };

  // chart width needs padding subtracted or it overflows the card
  const screenWidth = SCREEN_WIDTH;

  const chartConfig = {
    backgroundColor: "#FFFFFF",
    backgroundGradientFrom: "#FFFFFF",
    backgroundGradientTo: "#FFFFFF",
    decimalPlaces: 1,
    color: (opacity = 1) => `rgba(76, 175, 80, ${opacity})`,
    labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
    style: {
      borderRadius: 16,
    },
    propsForDots: {
      r: "6",
      strokeWidth: "2",
      stroke: "#4CAF50",
    },
  };

  // compute summary stats for the cards at the top
  const totalCarbon = chartData.reduce((sum, d) => sum + d.value, 0);
  const avgCarbon = totalCarbon / chartData.length;
  // lowest carbon day = best, highest = worst
  const bestDay = chartData.reduce(
    (min, d) => (d.value < min.value ? d : min),
    chartData[0],
  );
  const worstDay = chartData.reduce(
    (max, d) => (d.value > max.value ? d : max),
    chartData[0],
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backButton}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Weekly Carbon Trend</Text>
        <View style={{ width: 60 }} />
        {/* spacer to keep title centered */}
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total This Week</Text>
            <Text style={styles.statValue}>{totalCarbon.toFixed(1)} kg</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Daily Average</Text>
            <Text style={styles.statValue}>{avgCarbon.toFixed(1)} kg</Text>
          </View>
        </View>

        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Best Day 🌟</Text>
            <Text style={styles.statValue}>{bestDay?.date}</Text>
            <Text style={styles.statSubValue}>
              {bestDay?.value.toFixed(1)} kg
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Highest Day</Text>
            <Text style={styles.statValue}>{worstDay?.date}</Text>
            <Text style={styles.statSubValue}>
              {worstDay?.value.toFixed(1)} kg
            </Text>
          </View>
        </View>

        {/* Line Chart */}
        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Carbon Trend (Line Chart)</Text>
          <LineChart
            data={lineChartData}
            width={screenWidth - 64}
            height={220}
            chartConfig={chartConfig}
            bezier
            style={styles.chart}
            yAxisSuffix=" kg"
          />
        </View>

        {/* Bar Chart */}
        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Daily Breakdown (Bar Chart)</Text>
          <BarChart
            data={barChartData}
            width={screenWidth - 64}
            height={220}
            chartConfig={chartConfig}
            style={styles.chart}
            yAxisSuffix=" kg"
            showValuesOnTopOfBars
          />
        </View>

        {/* Daily Details */}
        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Daily Details</Text>
          {chartData.map((day, index) => (
            <View key={index} style={styles.dayRow}>
              <View style={styles.dayInfo}>
                <Text style={styles.dayLabel}>{day.date}</Text>
                <View
                  style={[styles.zoneIndicator, { backgroundColor: day.color }]}
                />
              </View>
              <Text style={styles.dayValue}>{day.value.toFixed(1)} kg CO₂</Text>
            </View>
          ))}
        </View>

        {/* Zone Legend */}
        <View style={styles.legendCard}>
          <Text style={styles.chartTitle}>Carbon Zones</Text>
          <View style={styles.legendRow}>
            <View style={[styles.legendDot, { backgroundColor: "#4CAF50" }]} />
            <Text style={styles.legendText}>
              Green Zone: 0-10 kg (Excellent)
            </Text>
          </View>
          <View style={styles.legendRow}>
            <View style={[styles.legendDot, { backgroundColor: "#FFC107" }]} />
            <Text style={styles.legendText}>Yellow Zone: 10-20 kg (Good)</Text>
          </View>
          <View style={styles.legendRow}>
            <View style={[styles.legendDot, { backgroundColor: "#F44336" }]} />
            <Text style={styles.legendText}>
              Red Zone: 20+ kg (Needs Improvement)
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F5F5",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  backButton: {
    fontSize: 16,
    color: "#4CAF50",
    fontWeight: "600",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  statsContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statLabel: {
    fontSize: 12,
    color: "#666",
    marginBottom: 8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
  },
  statSubValue: {
    fontSize: 14,
    color: "#4CAF50",
    marginTop: 4,
  },
  chartCard: {
    backgroundColor: "#FFFFFF",
    margin: 16,
    padding: 20,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 16,
  },
  chart: {
    borderRadius: 12,
  },
  dayRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  dayInfo: {
    flexDirection: "row",
    alignItems: "center",
  },
  dayLabel: {
    fontSize: 14,
    color: "#333",
    fontWeight: "500",
    marginRight: 12,
  },
  zoneIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  dayValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
  },
  legendCard: {
    backgroundColor: "#FFFFFF",
    margin: 16,
    marginBottom: 32,
    padding: 20,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  legendDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: 12,
  },
  legendText: {
    fontSize: 14,
    color: "#666",
  },
});

export default WeeklyChartScreen;
