/**
 * Stage transition utilities for the F1 Betting Platform
 * 
 * This module provides reusable functions for transitioning race weekends
 * between betting stages with proper validation and state management.
 * 
 * Stage Flow:
 * - Stage 0: Inactive (before race activation)
 * - Stage 1: Blind Bet (after admin activation, before practice)
 * - Stage 2: Post-Practice (24-hour window with visible odds)
 * - Stage 3: Post-Qualifying (until race start, higher fees)
 * - Stage 4: Race Complete (betting closed, settlement in progress)
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Lazy initialization of Supabase admin client
let supabaseAdmin: SupabaseClient | null = null;

function getSupabaseAdmin(): SupabaseClient {
  if (!supabaseAdmin) {
    supabaseAdmin = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );
  }
  return supabaseAdmin;
}

/**
 * Valid betting stages for race weekends
 */
export enum BettingStage {
  INACTIVE = 0,
  BLIND_BET = 1,
  POST_PRACTICE = 2,
  POST_QUALIFYING = 3,
  RACE_COMPLETE = 4
}

/**
 * Stage transition triggers
 */
export type StageTransitionTrigger = 
  | 'admin_activate'
  | 'practice_complete'
  | 'qualifying_complete'
  | 'race_start';

/**
 * Result of a stage transition operation
 */
export interface StageTransitionResult {
  success: boolean;
  previousStage: number;
  newStage: number;
  stageEndTime: Date | null;
  error?: string;
}

/**
 * Stage transition configuration
 */
interface StageTransitionConfig {
  from: BettingStage;
  to: BettingStage;
  trigger: StageTransitionTrigger;
  duration?: number; // milliseconds, undefined for indefinite
}

/**
 * Valid stage transitions
 */
const STAGE_TRANSITIONS: StageTransitionConfig[] = [
  {
    from: BettingStage.INACTIVE,
    to: BettingStage.BLIND_BET,
    trigger: 'admin_activate',
    duration: undefined // Indefinite until practice completes
  },
  {
    from: BettingStage.BLIND_BET,
    to: BettingStage.POST_PRACTICE,
    trigger: 'practice_complete',
    duration: 24 * 60 * 60 * 1000 // 24 hours
  },
  {
    from: BettingStage.POST_PRACTICE,
    to: BettingStage.POST_QUALIFYING,
    trigger: 'qualifying_complete',
    duration: undefined // Until race start
  },
  {
    from: BettingStage.POST_QUALIFYING,
    to: BettingStage.RACE_COMPLETE,
    trigger: 'race_start',
    duration: undefined // Indefinite until settlement
  }
];

/**
 * Validates if a stage transition is allowed
 * 
 * @param currentStage - The current stage of the race weekend
 * @param targetStage - The desired target stage
 * @returns True if the transition is valid, false otherwise
 */
export function isValidTransition(currentStage: number, targetStage: number): boolean {
  return STAGE_TRANSITIONS.some(
    transition => transition.from === currentStage && transition.to === targetStage
  );
}

/**
 * Gets the transition configuration for a specific trigger
 * 
 * @param trigger - The transition trigger
 * @returns The transition configuration or undefined if not found
 */
export function getTransitionByTrigger(trigger: StageTransitionTrigger): StageTransitionConfig | undefined {
  return STAGE_TRANSITIONS.find(t => t.trigger === trigger);
}

/**
 * Transitions a race weekend to a new stage
 * 
 * This function:
 * 1. Validates the current stage matches expectations
 * 2. Validates the transition is allowed
 * 3. Updates the race_weekend current_stage
 * 4. Sets stage_end_time based on transition duration
 * 
 * @param raceId - The UUID of the race weekend
 * @param targetStage - The target stage to transition to
 * @param trigger - The trigger causing this transition
 * @returns Result object with success status and details
 * 
 * @example
 * // Transition from Stage 1 to Stage 2 after practice
 * const result = await transitionStage(
 *   'race-uuid',
 *   BettingStage.POST_PRACTICE,
 *   'practice_complete'
 * );
 */
export async function transitionStage(
  raceId: string,
  targetStage: BettingStage,
  trigger: StageTransitionTrigger
): Promise<StageTransitionResult> {
  try {
    const supabaseAdmin = getSupabaseAdmin();

    // Step 1: Get current race weekend state
    const { data: raceWeekend, error: fetchError } = await supabaseAdmin
      .from('race_weekends')
      .select('id, current_stage, status')
      .eq('id', raceId)
      .single();

    if (fetchError || !raceWeekend) {
      return {
        success: false,
        previousStage: -1,
        newStage: -1,
        stageEndTime: null,
        error: `Race weekend not found: ${fetchError?.message || 'Unknown error'}`
      };
    }

    const currentStage = raceWeekend.current_stage;

    // Step 2: Validate the transition is allowed
    if (!isValidTransition(currentStage, targetStage)) {
      return {
        success: false,
        previousStage: currentStage,
        newStage: targetStage,
        stageEndTime: null,
        error: `Invalid stage transition from ${currentStage} to ${targetStage}`
      };
    }

    // Step 3: Get transition configuration
    const transitionConfig = STAGE_TRANSITIONS.find(
      t => t.from === currentStage && t.to === targetStage && t.trigger === trigger
    );

    if (!transitionConfig) {
      return {
        success: false,
        previousStage: currentStage,
        newStage: targetStage,
        stageEndTime: null,
        error: `No transition configuration found for trigger: ${trigger}`
      };
    }

    // Step 4: Calculate stage end time
    let stageEndTime: Date | null = null;
    if (transitionConfig.duration !== undefined) {
      stageEndTime = new Date(Date.now() + transitionConfig.duration);
    }

    // Step 5: Update race weekend
    const { error: updateError } = await supabaseAdmin
      .from('race_weekends')
      .update({
        current_stage: targetStage,
        stage_end_time: stageEndTime?.toISOString() || null,
        updated_at: new Date().toISOString()
      })
      .eq('id', raceId);

    if (updateError) {
      return {
        success: false,
        previousStage: currentStage,
        newStage: targetStage,
        stageEndTime: null,
        error: `Failed to update race weekend: ${updateError.message}`
      };
    }

    return {
      success: true,
      previousStage: currentStage,
      newStage: targetStage,
      stageEndTime
    };
  } catch (error) {
    return {
      success: false,
      previousStage: -1,
      newStage: -1,
      stageEndTime: null,
      error: `Unexpected error during stage transition: ${error instanceof Error ? error.message : 'Unknown error'}`
    };
  }
}

/**
 * Checks if a race weekend's stage has expired based on stage_end_time
 * 
 * @param raceId - The UUID of the race weekend
 * @returns True if the stage has expired, false otherwise
 * 
 * @example
 * const expired = await isStageExpired('race-uuid');
 * if (expired) {
 *   // Trigger automatic stage transition
 * }
 */
export async function isStageExpired(raceId: string): Promise<boolean> {
  try {
    const supabaseAdmin = getSupabaseAdmin();

    const { data: raceWeekend, error } = await supabaseAdmin
      .from('race_weekends')
      .select('stage_end_time')
      .eq('id', raceId)
      .single();

    if (error || !raceWeekend || !raceWeekend.stage_end_time) {
      return false;
    }

    const endTime = new Date(raceWeekend.stage_end_time);
    return Date.now() >= endTime.getTime();
  } catch (error) {
    console.error('Error checking stage expiration:', error);
    return false;
  }
}

/**
 * Gets the next stage in the sequence
 * 
 * @param currentStage - The current stage
 * @returns The next stage or null if no next stage exists
 */
export function getNextStage(currentStage: BettingStage): BettingStage | null {
  const transition = STAGE_TRANSITIONS.find(t => t.from === currentStage);
  return transition ? transition.to : null;
}

/**
 * Gets the duration for a specific stage (if defined)
 * 
 * @param stage - The betting stage
 * @returns Duration in milliseconds or undefined if indefinite
 */
export function getStageDuration(stage: BettingStage): number | undefined {
  const transition = STAGE_TRANSITIONS.find(t => t.to === stage);
  return transition?.duration;
}
