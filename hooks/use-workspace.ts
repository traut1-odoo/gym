"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface WorkspaceStore {
  currentWorkspaceId: string | null;
  setCurrentWorkspaceId: (id: string) => void;
}

// Simple in-memory store since we're not using zustand, use localStorage-backed state
let currentWorkspaceId: string | null = null;
const listeners: Set<() => void> = new Set();

export function setWorkspaceId(id: string) {
  currentWorkspaceId = id;
  if (typeof window !== "undefined") {
    localStorage.setItem("currentWorkspaceId", id);
  }
  listeners.forEach((fn) => fn());
}

export function getWorkspaceId(): string | null {
  if (typeof window !== "undefined") {
    return localStorage.getItem("currentWorkspaceId") || currentWorkspaceId;
  }
  return currentWorkspaceId;
}
