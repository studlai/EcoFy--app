// OnboardingDot.js
// small pagination dot used in the welcome screen carousel
import React from 'react';
import { View, StyleSheet } from 'react-native';

export default function OnboardingDot({ active }) {
  return (
    <View style={[styles.dot, active && styles.activeDot]} />
  );
}

const styles = StyleSheet.create({
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D3D3D3',
    marginHorizontal: 4,
  },
  activeDot: {
    width: 24,
    backgroundColor: '#4CAF50',
  },
});
