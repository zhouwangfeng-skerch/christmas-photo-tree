export interface BranchAnchor {
    index: number;
    a: number;
    r: number;
    y: number;
    x: number;
    screenY: number;
    front: number;
    side: number;
    depth: number;
}

export interface Projection {
    anchors: BranchAnchor[];
    cx: number;
    top: number;
    span: number;
    breadth: number;
    spread: number;
    progress: number;
    width: number;
    height: number;
}

export interface Scene {
    illuminate(): void;
    disperse(active: boolean): void;
    request(): void;
}

export function mountScene(signal: AbortSignal, projectPhotos: (frame: Projection) => void, onDisperse: (active: boolean) => void): Scene;
