# Stage Transitions Module

This module provides utilities for managing race weekend stage transitions in the F1 Betting Platform.

## Overview

Race weekends progress through 5 stages:
- **Stage 0**: Inactive (before race activation)
- **Stage 1**: Blind Bet (after admin activation, odds hidden)
- **Stage 2**: Post-Practice (24-hour window, odds visible)
- **Stage 3**: Post-Qualifying (until race start, higher fees)
- **Stage 4**: Race Complete (betting closed, settlement)

## Stage Transition Rules

Valid transitions follow a strict sequence:

```
Stage 0 → Stage 1 (admin_activate)
Stage 1 → Stage 2 (practice_complete, 24-hour duration)
Stage 2 → Stage 3 (qualifying_complete)
Stage 3 → Stage 4 (race_start)
```

## API Reference

### `transitionStage(raceId, targetStage, trigger)`

Transitions a race weekend to a new stage with validation.

**Parameters:**
- `raceId` (string): UUID of the race weekend
- `targetStage` (BettingStage): Target stage to transition to
- `trigger` (StageTransitionTrigger): The trigger causing this transition

**Returns:** `Promise<StageTransitionResult>`

**Example:**
```typescript
import { transitionStage, BettingStage } from './stage-transitions';

// Transition from Stage 1 to Stage 2 after practice
const result = await transitionStage(
  'race-uuid',
  BettingStage.POST_PRACTICE,
  'practice_complete'
);

if (result.success) {
  console.log(`Transitioned from ${result.previousStage} to ${result.newStage}`);
  console.log(`Stage ends at: ${result.stageEndTime}`);
} else {
  console.error(`Transition failed: ${result.error}`);
}
```

### `isValidTransition(currentStage, targetStage)`

Validates if a stage transition is allowed.

**Parameters:**
- `currentStage` (number): Current stage of the race weekend
- `targetStage` (number): Desired target stage

**Returns:** `boolean`

**Example:**
```typescript
import { isValidTransition, BettingStage } from './stage-transitions';

if (isValidTransition(BettingStage.BLIND_BET, BettingStage.POST_PRACTICE)) {
  // Transition is valid
}
```

### `isStageExpired(raceId)`

Checks if a race weekend's stage has expired based on `stage_end_time`.

**Parameters:**
- `raceId` (string): UUID of the race weekend

**Returns:** `Promise<boolean>`

**Example:**
```typescript
import { isStageExpired } from './stage-transitions';

const expired = await isStageExpired('race-uuid');
if (expired) {
  // Trigger automatic stage transition
}
```

### `getNextStage(currentStage)`

Gets the next stage in the sequence.

**Parameters:**
- `currentStage` (BettingStage): Current stage

**Returns:** `BettingStage | null`

**Example:**
```typescript
import { getNextStage, BettingStage } from './stage-transitions';

const next = getNextStage(BettingStage.BLIND_BET);
// Returns BettingStage.POST_PRACTICE
```

### `getStageDuration(stage)`

Gets the duration for a specific stage (if defined).

**Parameters:**
- `stage` (BettingStage): The betting stage

**Returns:** `number | undefined` (milliseconds)

**Example:**
```typescript
import { getStageDuration, BettingStage } from './stage-transitions';

const duration = getStageDuration(BettingStage.POST_PRACTICE);
// Returns 86400000 (24 hours in milliseconds)
```

## Usage in Admin Endpoints

Admin endpoints can use this module to activate races and manually trigger transitions:

```typescript
import { transitionStage, BettingStage } from '../lib/stage-transitions';

// In POST /api/admin/activate-weekend
const result = await transitionStage(
  raceId,
  BettingStage.BLIND_BET,
  'admin_activate'
);
```

## Usage in Cron Jobs

Cron jobs can use this module to automatically transition stages:

```typescript
import { transitionStage, isStageExpired, BettingStage } from '../lib/stage-transitions';

// Check if Stage 2 has expired
if (await isStageExpired(raceId)) {
  // Transition to Stage 3
  await transitionStage(
    raceId,
    BettingStage.POST_QUALIFYING,
    'qualifying_complete'
  );
}
```

## Stage Duration Configuration

- **Stage 1 (Blind Bet)**: Indefinite (until practice completes)
- **Stage 2 (Post-Practice)**: 24 hours
- **Stage 3 (Post-Qualifying)**: Indefinite (until race start)
- **Stage 4 (Race Complete)**: Indefinite (until settlement)

## Error Handling

The `transitionStage` function returns a result object with error details:

```typescript
{
  success: false,
  previousStage: 1,
  newStage: 3,
  stageEndTime: null,
  error: "Invalid stage transition from 1 to 3"
}
```

Common errors:
- Race weekend not found
- Invalid stage transition (skipping stages)
- No transition configuration for trigger
- Database update failure

## Validation Rules

1. **Sequential Transitions**: Stages must progress in order (can't skip stages)
2. **Trigger Matching**: Each transition requires the correct trigger
3. **Race Status**: Race must be in 'active' status for transitions
4. **Single Active Race**: Only one race can be active at a time (enforced elsewhere)
