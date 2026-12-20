// src/features/steps/components/ManageSteps.jsx
import React, { useState } from 'react';
import { useProjectsContext } from '../../projects/hooks/useProjectsContext';
import { useStepCalculation } from '../hooks/useStepCalculation';
import StepWizard from './StepWizard';
import ComponentEndingWizard from './ComponentEndingWizard';
import PageHeader from '../../../shared/components/PageHeader';
import TabBar from '../../../shared/components/TabBar';
import { isOnePieceProject, getPieceDisplayName } from '../../../shared/utils/onePieceUtils';
import StepsList from '../../projects/components/ManageSteps/StepsList';
import EditPatternModal from './edit/EditPatternModal';
import EditStepRouter from './edit/EditStepRouter';
import {
  PrepStepModal,
  getPrepNoteConfig,
  usePrepNoteManager,
  useAfterNoteManager,
  AssemblyNoteModal
} from '../../../shared/components/PrepStepSystem';
import {
  getStepPatternName,
  isInitializationStep,
  isFinishingStep,
  isAdvancedRowByRowPattern,
  getComponentStatusWithDisplay
} from '../../../shared/utils/stepDisplayUtils';
import DeleteStepModal from '../../../shared/components/modals/DeleteStepModal';
import { getHumanReadableDescription } from '../../../shared/utils/stepDescriptionUtils';
import {
  getEditSafety,
  EDIT_SAFETY,
  isPatternEditSafe
} from '../../../shared/utils/editSafetyUtils';
import CascadingEditWarningModal from '../../../shared/components/modals/CascadingEditWarningModal';


/**
 * ManageSteps - Component step management interface
 * 
 * Handles step creation, editing, deletion, and navigation
 * for component construction workflows
 */
const ManageSteps = ({ componentIndex, onBack, onStartKnitting, onGoToLanding, onChangeTab, mode = 'project' }) => {
  // ===== STATE MANAGEMENT =====
  const { currentProject, dispatch } = useProjectsContext();
  const { calculateEffect } = useStepCalculation();
  const [isEditing, setIsEditing] = useState(false);
  const [editingStepIndex, setEditingStepIndex] = useState(null);
  const [editMode, setEditMode] = useState(null); // 'pattern' | 'configuration' | 'rowByRow' | null
  const [showEndingWizard, setShowEndingWizard] = useState(false);
  const [showEditPatternModal, setShowEditPatternModal] = useState(false);
  const [showEditConfigScreen, setShowEditConfigScreen] = useState(false);
  const [showDeleteStepModal, setShowDeleteStepModal] = useState(false);
  const [stepToDelete, setStepToDelete] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [editingPrepNoteStepIndex, setEditingPrepNoteStepIndex] = useState(null);
  const [editingAfterNoteStepIndex, setEditingAfterNoteStepIndex] = useState(null);


  const [showCascadingWarning, setShowCascadingWarning] = useState(false);
  const [pendingCascadingEdit, setPendingCascadingEdit] = useState(null);


  // ===== PREP NOTE MANAGEMENT =====
  const {
    isModalOpen: isPrepNoteModalOpen,
    currentNote: currentPrepNote,
    handleOpenModal: handleOpenPrepNoteModal,
    handleCloseModal: handleClosePrepNoteModal,
    handleSaveNote: handleSavePrepNote
  } = usePrepNoteManager('', (note) => {
    if (editingPrepNoteStepIndex !== null) {
      dispatch({
        type: 'UPDATE_STEP_PREP_NOTE',
        payload: {
          componentIndex,
          stepIndex: editingPrepNoteStepIndex,
          prepNote: note
        }
      });
      setEditingPrepNoteStepIndex(null);
    }
  });

  // ===== AFTER NOTE MANAGEMENT =====
  const {
    isModalOpen: isAfterNoteModalOpen,
    currentNote: currentAfterNote,
    handleOpenModal: handleOpenAfterNoteModal,
    handleCloseModal: handleCloseAfterNoteModal,
    handleSaveNote: handleSaveAfterNote
  } = useAfterNoteManager('', (note) => {
    if (editingAfterNoteStepIndex !== null) {
      dispatch({
        type: 'UPDATE_STEP_AFTER_NOTE',
        payload: {
          componentIndex,
          stepIndex: editingAfterNoteStepIndex,
          afterNote: note
        }
      });
      setEditingAfterNoteStepIndex(null);
    }
  });

  // ===== VALIDATION =====
  if (!currentProject || componentIndex === null || !currentProject.components[componentIndex]) {
    return (
      <div className="min-h-screen bg-yarn-50 flex items-center justify-center">
        <div className="text-center bg-white rounded-xl p-6 shadow-lg border-2 border-wool-200">
          <div className="text-4xl mb-4">❌</div>
          <h3 className="text-lg font-medium text-wool-600 mb-2">Component not found</h3>
          <button onClick={onBack} className="btn-primary btn-sm">← Back</button>
        </div>
      </div>
    );
  }

  const component = currentProject.components[componentIndex];

  // One-piece project (hat, cowl...): show the project, never "the component"
  const isOnePiece = mode === 'project' && isOnePieceProject(currentProject);
  const pieceName = getPieceDisplayName(currentProject, component);

  // Turn a one-piece project into a normal multi-piece project
  const handleAddAnotherPiece = () => {
    dispatch({
      type: 'UPDATE_PROJECT',
      payload: { ...currentProject, singlePiece: false }
    });
    if (onChangeTab) {
      onChangeTab('components');
    } else {
      onBack();
    }
  };

  const getComponentStatus = () => {
    return getComponentStatusWithDisplay(component, currentProject.id);
  };

  const componentStatus = getComponentStatus();

  // ===== COMPONENT STATE HELPERS =====
  const isComponentFinished = () => {
    return component.steps.some(step => isFinishingStep(step));
  };

  const isComponentFullyEntered = () => {
    if (isComponentFinished()) return true;
    if (component.steps.length > 0) {
      const lastStep = component.steps[component.steps.length - 1];
      return lastStep.endingStitches === 0;
    }
    return false;
  };

  // ===== COMPONENT STATE HELPERS ===== 
  // (Keep these mostly the same, but add a comment)

  const getEditableStepIndex = () => {
    // NOTE: This function is now mainly used for UI hints
    // Actual edit permissions are determined by checkEditSafety()
    if (isComponentFinished()) return -1;
    for (let i = component.steps.length - 1; i >= 0; i--) {
      if (!component.steps[i].completed) {
        return i;
      }
    }
    return -1;
  };

  // Simplify getDeletableStepIndex - any non-first step can be deleted
  const getDeletableStepIndex = (targetStepIndex) => {
    if (targetStepIndex === 0) return -1;
    return targetStepIndex;
  };

  const editableStepIndex = getEditableStepIndex();

  // ===== TAB NAVIGATION =====
  const handleTabChange = (tabId) => {
    // One-piece project: this screen IS the Pattern tab, so stay here
    if (isOnePiece && tabId === 'components') return;
    // All tab changes should navigate back to ProjectDetail with the selected tab
    // This includes "components" - user wants to see the component list, not stay in ManageSteps
    if (onChangeTab) {
      onChangeTab(tabId);
    } else {
      // Fallback: just go back (assumes ProjectDetail will handle)
      onBack();
    }
  };

  // ===== NOTE HANDLERS =====
  const handlePrepNoteClick = (stepIndex) => {
    const step = component.steps[stepIndex];
    const currentNote = step.prepNote ||
      step.wizardConfig?.prepNote ||
      step.advancedWizardConfig?.prepNote ||
      '';

    setEditingPrepNoteStepIndex(stepIndex);
    handleSavePrepNote(currentNote);
    handleOpenPrepNoteModal();
  };

  const handleAfterNoteClick = (stepIndex) => {
    const step = component.steps[stepIndex];
    const currentNote = step.afterNote ||
      step.wizardConfig?.afterNote ||
      step.advancedWizardConfig?.afterNote ||
      '';

    setEditingAfterNoteStepIndex(stepIndex);
    handleSaveAfterNote(currentNote);
    handleOpenAfterNoteModal();
  };

  // ===== NAVIGATION HANDLERS =====
  const handleKnittingView = () => {
    if (onStartKnitting) {
      onStartKnitting(componentIndex);
    }
  };

  const handleViewAllComponents = () => {
    onBack();
  };

  const handleNavigateToProject = () => {
    onBack();
  };

  // ===== MENU HANDLERS =====
  const handleMenuToggle = (stepId, event) => {
    event.stopPropagation();
    setOpenMenuId(openMenuId === stepId ? null : stepId);
  };

  // ===== EDIT SAFETY HELPERS =====
  const getFollowingStepsCount = (stepIndex) => {
    return component.steps.length - stepIndex - 1;
  };

  const deleteFollowingSteps = (fromIndex) => {
    // Delete all steps after the specified index
    for (let i = component.steps.length - 1; i > fromIndex; i--) {
      dispatch({
        type: 'DELETE_STEP',
        payload: { componentIndex, stepIndex: i }
      });
    }
  };

  const checkEditSafety = (stepIndex, editType, onProceed) => {
    const step = component.steps[stepIndex];
    const editSafety = getEditSafety(step, stepIndex, editType);
    const followingStepsCount = getFollowingStepsCount(stepIndex);

    // BLOCKED edits - show alert
    if (editSafety.safety === EDIT_SAFETY.BLOCKED) {
      alert(editSafety.reason);
      setOpenMenuId(null);
      return false;
    }

    // SAFE edits - proceed immediately
    if (editSafety.safety === EDIT_SAFETY.SAFE) {
      onProceed();
      return true;
    }

    // CASCADING edits - check if there are following steps
    if (editSafety.safety === EDIT_SAFETY.CASCADING) {
      if (followingStepsCount === 0) {
        // No following steps, safe to proceed
        onProceed();
        return true;
      }

      // Show warning modal
      setPendingCascadingEdit({
        stepIndex,
        editType,
        onProceed,
        followingStepsCount,
        stepDescription: getHumanReadableDescription(step)
      });
      setShowCascadingWarning(true);
      return false;
    }

    return false;
  };

  const handleCascadingEditConfirm = () => {
    if (pendingCascadingEdit) {
      // Delete following steps
      deleteFollowingSteps(pendingCascadingEdit.stepIndex);

      // Proceed with the edit
      pendingCascadingEdit.onProceed();

      // Clean up
      setShowCascadingWarning(false);
      setPendingCascadingEdit(null);
    }
  };

  const handleCascadingEditCancel = () => {
    setShowCascadingWarning(false);
    setPendingCascadingEdit(null);
    setOpenMenuId(null);
  };

  // ===== UPDATED MENU HANDLERS =====
  const handleEditStepFromMenu = (stepIndex, event) => {
    event.stopPropagation();

    checkEditSafety(stepIndex, 'full_step', () => {
      setEditingStepIndex(stepIndex);
      setIsEditing(true);
      setOpenMenuId(null);
    });
  };

  const handleEditPatternFromMenu = (stepIndex, event) => {
    event.stopPropagation();
    const step = component.steps[stepIndex];
    const patternName = getStepPatternName(step);

    // Check if this is an advanced pattern that needs row-by-row editing
    if (isAdvancedRowByRowPattern(patternName)) {
      checkEditSafety(stepIndex, 'pattern', () => {
        setEditingStepIndex(stepIndex);
        setEditMode('pattern');  // ← CHANGED from 'rowByRow' to 'pattern'
        setIsEditing(true);
        setOpenMenuId(null);
      });
      return;
    }

    // CHECK FOR STRIPES PATTERN - Safe edit (text/color only)
    if (patternName === 'Stripes') {
      // Stripes editing is SAFE - no stitch count changes
      setEditingStepIndex(stepIndex);
      setEditMode('pattern');
      setIsEditing(true);
      setOpenMenuId(null);
      return;
    }

    // Two-Color Brioche - Safe edit (text/color only)
    if (patternName === 'Two-Color Brioche') {
      // Brioche editing is SAFE - no stitch count changes
      setEditingStepIndex(stepIndex);
      setEditMode('brioche_color');
      setIsEditing(true);
      setOpenMenuId(null);
      return;
    }

    // For other simple patterns, use the modal (potentially cascading)
    checkEditSafety(stepIndex, 'pattern', () => {
      setEditingStepIndex(stepIndex);
      setShowEditPatternModal(true);
      setOpenMenuId(null);
    });
  };

  // ✨ UPDATED: Handle Edit Color from menu (for 2-color brioche) - ALWAYS SAFE
  const handleEditColorFromMenu = (stepIndex, event) => {
    event.stopPropagation();

    // Brioche color editing is SAFE - no cascade check needed
    setEditingStepIndex(stepIndex);
    setEditMode('brioche_color');
    setIsEditing(true);
    setOpenMenuId(null);
  };

  const handleEditConfigFromMenu = (stepIndex, event) => {
    event.stopPropagation();
    console.log('🔧 Edit Config clicked for step', stepIndex);

    // ✅ REMOVED: Safety check - allow editing configuration without warnings
    // User can manually adjust following steps if needed
    setEditingStepIndex(stepIndex);
    setShowEditConfigScreen(true);


    setOpenMenuId(null);
  };

  // DELETE handler stays mostly the same, but we can simplify it
  const handleDeleteStepFromMenu = (stepIndex, event) => {
    event.stopPropagation();

    // First step cannot be deleted
    if (stepIndex === 0) {
      alert(`The first step cannot be deleted as it defines how the ${isOnePiece ? 'project' : 'component'} begins.`);
      setOpenMenuId(null);
      return;
    }

    const stepToDelete = component.steps[stepIndex];
    const stepDescription = getHumanReadableDescription(stepToDelete);

    setStepToDelete({
      step: {
        ...stepToDelete,
        description: stepDescription
      },
      index: stepIndex
    });
    setShowDeleteStepModal(true);
    setOpenMenuId(null);
  };

  const handleCopyStep = (stepIndex, event) => {
    event.stopPropagation();
    const step = component.steps[stepIndex];

    // The copy is added at the end, so it starts where the last step ends
    const lastStep = component.steps[component.steps.length - 1];
    const newStartingStitches = lastStep?.endingStitches ?? step.startingStitches ?? 0;
    const startingStitchesChanged = newStartingStitches !== step.startingStitches;
    const hasShaping = step.wizardConfig?.hasShaping || step.advancedWizardConfig?.hasShaping;

    // Deep clone the step with a new ID and reset completion
    let copiedStep = {
      ...step,
      id: crypto.randomUUID(),
      completed: false
    };

    if (startingStitchesChanged && step.wizardConfig && !hasShaping) {
      // Recalculate row by row from the new starting stitches, the same way
      // the step wizard does when a step is saved
      const construction = step.construction || component.construction || 'flat';
      const effect = calculateEffect(step.wizardConfig, newStartingStitches, construction);

      if (effect?.success) {
        copiedStep = {
          ...copiedStep,
          startingStitches: newStartingStitches,
          endingStitches: effect.endingStitches,
          expectedStitches: effect.endingStitches,
          totalRows: effect.totalRows ?? copiedStep.totalRows,
          calculatedRows: effect.calculatedRows || effect.calculation?.rows || effect.rows || copiedStep.calculatedRows
        };
      }
    } else if (startingStitchesChanged && hasShaping) {
      // Shaping steps store stitch math calculated for their original
      // starting count, so it can't be safely re-run here
      window.alert(
        `This step's shaping was set up for ${step.startingStitches} stitches, ` +
        `but the copy starts at ${newStartingStitches}. ` +
        `Please edit the copied step's shaping so the stitch counts are correct.`
      );
      copiedStep = { ...copiedStep, startingStitches: newStartingStitches };
    }

    // Dispatch the COPY_STEP action
    dispatch({
      type: 'COPY_STEP',
      payload: { componentIndex, stepToCopy: copiedStep }
    });

    setOpenMenuId(null);
  };

  const handleCopyStepPattern = (stepIndex, event) => {
    event.stopPropagation();
    const step = component.steps[stepIndex];

    let patternDescription = '';
    if (step.wizardConfig?.stitchPattern) {
      const pattern = step.wizardConfig.stitchPattern.pattern ||
        step.wizardConfig.stitchPattern.category;
      patternDescription = pattern;

      if (step.wizardConfig.duration?.type === 'rows' &&
        step.wizardConfig.duration?.value) {
        patternDescription += ` for ${step.wizardConfig.duration.value} rows`;
      }

      if (step.advancedWizardConfig?.hasShaping) {
        const shaping = step.advancedWizardConfig.shapingConfig;
        patternDescription += ` with ${shaping.shapingType}s`;
      }
    } else {
      patternDescription = step.description;
    }

    const copied = window.prompt(
      'Copy this pattern for reuse:\n\n(You can modify this before using it in a new step)',
      patternDescription
    );

    if (copied && copied.trim() !== '') {
      alert(`Pattern copied: "${copied.trim()}"\n\nYou can use this when creating your next step!`);
    }

    setOpenMenuId(null);
  };

  // ===== STEP MANAGEMENT HANDLERS =====
  const handleAddNewStep = () => {
    setEditingStepIndex(null);
    setIsEditing(true);
  };

  const handleBackFromWizard = () => {
    setIsEditing(false);
    setEditingStepIndex(null);
    setEditMode(null);
  };

  const handleFinishComponent = () => {
    setShowEndingWizard(true);
  };

  const handleEndingComplete = (endingStep) => {
    dispatch({
      type: 'ADD_STEP',
      payload: { componentIndex, step: endingStep }
    });
    setShowEndingWizard(false);
  };

  const handleBackFromEnding = () => {
    setShowEndingWizard(false);
  };

  // ===== PATTERN EDITING HANDLERS =====
  const handleSavePatternChanges = (newPatternData) => {
    const step = component.steps[editingStepIndex];
    const hasRowsInPatternChanged =
      step.wizardConfig.stitchPattern.rowsInPattern !== newPatternData.rowsInPattern;

    const updatedWizardConfig = {
      ...step.wizardConfig,
      stitchPattern: {
        ...step.wizardConfig.stitchPattern,
        ...newPatternData
      }
    };

    const mockStep = {
      ...step,
      wizardConfig: updatedWizardConfig
    };
    const regeneratedDescription = getHumanReadableDescription(mockStep);

    if (hasRowsInPatternChanged && step.wizardConfig.duration?.type === 'repeats') {
      const repeats = parseInt(step.wizardConfig.duration.value) || 1;
      const newRowsInPattern = parseInt(newPatternData.rowsInPattern) || 1;
      const newTotalRows = repeats * newRowsInPattern;

      dispatch({
        type: 'UPDATE_STEP',
        payload: {
          componentIndex,
          stepIndex: editingStepIndex,
          step: {
            ...step,
            wizardConfig: updatedWizardConfig,
            totalRows: newTotalRows,
            description: regeneratedDescription
          }
        }
      });
    } else {
      dispatch({
        type: 'UPDATE_STEP',
        payload: {
          componentIndex,
          stepIndex: editingStepIndex,
          step: {
            ...step,
            wizardConfig: updatedWizardConfig,
            description: regeneratedDescription
          }
        }
      });
    }

    setShowEditPatternModal(false);
    setEditingStepIndex(null);
  };

  const handleClosePatternModal = () => {
    setShowEditPatternModal(false);
    setEditingStepIndex(null);
  };

  const handleRouteToPatternBuilder = () => {
    setShowEditPatternModal(false);
    setEditMode('pattern');
    setIsEditing(true);
    // editingStepIndex is already set when the modal opened, so no need to set it again
  };

  // ===== STATUS ICON HELPER =====
  const getStatusIcon = (statusType) => {
    const statusIcons = {
      'ready_to_knit': '⚡',
      'in_progress': '🧶',
      'complete': '✅',
      'edit_mode': '🔧',
      'planning': '📝',
      'dormant': '😴',
      'frogged': '🐸'
    };
    return statusIcons[statusType] || '🔧';
  };

  // ===== CONDITIONAL RENDERS =====

  // Step editing - Smart routing
  if (isEditing) {
    // CREATE flow - use wizard
    if (!editingStepIndex) {
      return (
        <StepWizard
          componentIndex={componentIndex}
          editingStepIndex={null}
          editMode={null}
          onBack={handleBackFromWizard}
          onGoToLanding={onGoToLanding}
          mode={mode}
        />
      );
    }

    // EDIT flow - use router for specific edits
    if (editMode === 'rowByRow' || editMode === 'duration' || editMode === 'shaping' || editMode === 'pattern' || editMode === 'brioche_color') {
      return (
        <EditStepRouter
          componentIndex={componentIndex}
          editingStepIndex={editingStepIndex}
          editType={editMode}
          onBack={handleBackFromWizard}
          onGoToLanding={onGoToLanding}
        />
      );
    }

    // Full step edit - use StepWizard for now (will migrate later)
    return (
      <StepWizard
        componentIndex={componentIndex}
        editingStepIndex={editingStepIndex}
        editMode={editMode}
        onBack={handleBackFromWizard}
        onGoToLanding={onGoToLanding}
        mode={mode}
      />
    );
  }

  // Component ending wizard
  if (showEndingWizard) {
    return (
      <ComponentEndingWizard
        component={component}
        projectName={currentProject?.name}
        onBack={handleBackFromEnding}
        onComplete={handleEndingComplete}
        onNavigateToProject={handleNavigateToProject}
        onGoToLanding={onGoToLanding}
        isOnePiece={isOnePiece}
      />
    );
  }

  // Configuration editing screen
  if (showEditConfigScreen) {
    return (
      <EditStepRouter
        componentIndex={componentIndex}
        editingStepIndex={editingStepIndex}
        editType="config"
        onBack={() => {
          setShowEditConfigScreen(false);
          setEditingStepIndex(null);
        }}
        onGoToLanding={onGoToLanding}
      />
    );
  }

  // ===== MAIN RENDER =====
  return (
    <div className="min-h-screen bg-yarn-50">
      <div className="app-container bg-white min-h-screen shadow-lg">
        {/* Header with branding and navigation */}
        <PageHeader
          useBranding={true}
          onHome={onGoToLanding}
          compact={true}
          onBack={onBack}
          showCancelButton={true}
          onCancel={onBack}
        />

        {/* Project Tabs */}
        <TabBar currentTab="components" onTabChange={handleTabChange}>
          <TabBar.Tab id="overview" label="Overview" />
          <TabBar.Tab id="components" label={isOnePiece ? 'Pattern' : 'Components'} />
          <TabBar.Tab id="details" label="Details" />
          <TabBar.Tab id="checklist" label="Checklist" />
        </TabBar>

        {/* Component Status Bar */}
        <div className={`${componentStatus.headerStyle} rounded-xl p-3 mx-6 mt-6 mb-4`}>
          <div className="flex items-center gap-3">
            <span className="text-2xl flex-shrink-0">{getStatusIcon(componentStatus.status)}</span>
            <div className="flex-1">
              <p className="text-lg font-medium">
                {`${pieceName} - ${componentStatus.display.replace(/^[^\w\s]+\s*/, '')}`}
              </p>
              <p className="text-xs mt-1">
                {isOnePiece
                  ? `Managing ${component.steps.length} steps`
                  : `${currentProject?.name} • Managing ${component.steps.length} steps`}
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 pb-6 pt-3 bg-yarn-50 stack-lg">
          <StepsList
            component={component}
            componentName={pieceName}
            editableStepIndex={editableStepIndex}
            isComponentFinished={isComponentFinished}
            openMenuId={openMenuId}
            onAddStep={handleAddNewStep}
            onFinishComponent={handleFinishComponent}
            onMenuToggle={handleMenuToggle}
            onEditStep={handleEditStepFromMenu}
            onEditPattern={handleEditPatternFromMenu}
            onEditConfig={handleEditConfigFromMenu}
            onEditColor={handleEditColorFromMenu}  // ✨ NEW
            onDeleteStep={handleDeleteStepFromMenu}
            onPrepNoteClick={handlePrepNoteClick}
            onAfterNoteClick={handleAfterNoteClick}
            onStartKnitting={handleKnittingView}
            onBack={handleViewAllComponents}
            project={currentProject}
            onCopyStep={handleCopyStep}  // Add this line
          />

          {/* Editing Rules Info */}
          {editableStepIndex !== -1 && !isComponentFinished() && (
            <div className="bg-yarn-100 border border-yarn-200 rounded-lg p-3">
              <p className="text-xs text-yarn-700 text-center">
                💡 Safe edits (pattern text, colors, notes) can be made to any step. Changes that affect stitch counts will prompt you to delete following steps.
              </p>
            </div>
          )}

          {/* Action Buttons - REMOVED: Finish button now in Step Options */}
          {!isComponentFullyEntered() ? (
            <div className="flex gap-3">
              <button
                onClick={handleAddNewStep}
                className="w-full btn-primary flex items-center justify-center gap-2"
              >
                <span className="text-lg">➕</span>
                Add Step
              </button>
            </div>
          ) : (
            <div className="flex gap-3">
              <button
                onClick={handleViewAllComponents}
                className="flex-1 btn-secondary flex items-center justify-center gap-2"
              >
                <span className="text-lg">📋</span>
                View Project
              </button>
              <button
                onClick={handleKnittingView}
                className="flex-1 btn-primary flex items-center justify-center gap-2"
              >
                <span className="text-lg">🧶</span>
                Start Knitting
              </button>
            </div>
          )}
        </div>

        {/* One-piece project: way out to a multi-piece project */}
        {isOnePiece && (
          <div className="px-6 pb-6 text-center">
            <button
              onClick={handleAddAnotherPiece}
              className="text-sm text-sage-600 hover:text-sage-700 font-medium underline"
            >
              + Add another piece (like a separate brim)
            </button>
          </div>
        )}

        {/* ===== MODALS & OVERLAYS ===== */}

        {/* Cascading Edit Warning Modal */}
        {showCascadingWarning && pendingCascadingEdit && (
          <CascadingEditWarningModal
            isOpen={showCascadingWarning}
            onClose={handleCascadingEditCancel}
            onDeleteAndContinue={handleCascadingEditConfirm}
            stepIndex={pendingCascadingEdit.stepIndex}
            followingStepsCount={pendingCascadingEdit.followingStepsCount}
            stepDescription={pendingCascadingEdit.stepDescription}
          />
        )}

        {/* Delete Step Modal */}
        {showDeleteStepModal && stepToDelete && (
          <DeleteStepModal
            step={stepToDelete.step}
            onClose={() => {
              setShowDeleteStepModal(false);
              setStepToDelete(null);
            }}
            onDelete={() => {
              dispatch({
                type: 'DELETE_STEP',
                payload: { componentIndex, stepIndex: stepToDelete.index }
              });
              setShowDeleteStepModal(false);
              setStepToDelete(null);
            }}
          />
        )}

        {/* Assembly Note Modal */}
        <AssemblyNoteModal
          isOpen={isAfterNoteModalOpen}
          onClose={handleCloseAfterNoteModal}
          onSave={handleSaveAfterNote}
          existingNote={currentAfterNote}
          title="Assembly Notes"
          subtitle="Add notes for what to do after completing this step"
        />

        {/* Prep Note Editing Modal */}
        <PrepStepModal
          isOpen={isPrepNoteModalOpen}
          onClose={handleClosePrepNoteModal}
          onSave={handleSavePrepNote}
          existingNote={currentPrepNote}
          title="Edit Preparation Note"
          subtitle="Update the setup note for this step"
          {...getPrepNoteConfig('stepWizard')}
        />

        {/* Edit Pattern Modal - Only for simple patterns */}
        <EditPatternModal
          isOpen={showEditPatternModal}
          onClose={handleClosePatternModal}
          onSave={handleSavePatternChanges}
          currentStep={editingStepIndex !== null ? component.steps[editingStepIndex] : null}
          title="Edit Pattern"
          onRouteToAdvancedEdit={handleRouteToPatternBuilder}
        />
      </div>
    </div>
  );
};

export default ManageSteps;