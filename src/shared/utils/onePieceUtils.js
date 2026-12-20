// src/shared/utils/onePieceUtils.js
/**
 * One-piece projects (hats, cowls, scarves...)
 *
 * A one-piece project still stores exactly one component under the hood, so
 * steps, knitting mode, progress and backups work unchanged. The UI just never
 * shows that component: the project IS the piece.
 *
 * project.singlePiece:
 *   true      -> one-piece project (chosen at creation)
 *   false     -> normal multi-component project
 *   undefined -> older project: treated as one-piece only if it has exactly
 *                one component (a project with several keeps the normal view)
 */

// Project types where "knit in one piece?" defaults to yes
export const ONE_PIECE_DEFAULT_TYPES = ['hat', 'scarf_cowl'];

export const defaultsToOnePiece = (projectType) =>
    ONE_PIECE_DEFAULT_TYPES.includes(projectType);

/**
 * Should this project use the one-piece view?
 */
export const isOnePieceProject = (project) => {
    if (!project) return false;
    if (project.isNotepadMode) return false; // notepad swatches have their own UI
    const componentCount = project.components?.length || 0;
    if (componentCount > 1) return false;
    if (project.singlePiece === true) return true;
    if (project.singlePiece === false) return false;
    return componentCount === 1;
};

/**
 * The hidden component of a one-piece project (or null if not set up yet)
 */
export const getOnePieceComponent = (project) =>
    isOnePieceProject(project) ? project.components?.[0] || null : null;

/**
 * Name to show for a piece: the project name in a one-piece project
 * (so a hat is "Hat", never "the Hat component"), otherwise the component name.
 */
export const getPieceDisplayName = (project, component) =>
    isOnePieceProject(project) ? (project?.name || component?.name || '') : (component?.name || '');
