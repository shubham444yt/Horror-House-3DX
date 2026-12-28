import * as THREE from 'three'
import { getTexture } from '@/lib/game/textures'

let mats = null

/** Shared materials for the whole house (built once on the client). */
export function getMaterials() {
  if (mats) return mats
  const std = (tex, opts = {}) =>
    new THREE.MeshStandardMaterial({
      map: tex ? getTexture(tex) : null,
      roughness: 0.92,
      metalness: 0.02,
      ...opts,
    })

  mats = {
    // walls
    plasterHall: std('plaster', { color: '#8d9084' }),
    plaster: std('plaster', { color: '#7f827c' }),
    paperLiving: std('paperLiving', { color: '#b7c2bc', roughness: 0.95 }),
    paperBed: std('paperBed', { color: '#c7bdbc', roughness: 0.95 }),
    brick: std('brick', { color: '#b8b2ac' }),
    wainscot: std('wainscot', { color: '#b3a79c', roughness: 0.7, metalness: 0.08 }),
    // Flat ceilings face downward only (FrontSide) so they never bleed through upper floors.
    ceiling: std('ceiling', { color: '#8b8578', side: THREE.FrontSide }),
    ceilingDark: std('ceiling', { color: '#5d5a54', side: THREE.FrontSide }),
    ceilingDouble: std('ceiling', { color: '#8b8578', side: THREE.DoubleSide }),
    // floors
    woodFloor: std('woodFloor', { color: '#b3a091', roughness: 0.55, metalness: 0.2 }),
    woodFloorDim: std('woodFloor', { color: '#94857a', roughness: 0.6, metalness: 0.16 }),
    concrete: std('concrete', { color: '#a6b0b0', roughness: 0.42, metalness: 0.32 }),
    // woodwork & furniture
    mahogany: std('mahogany', { color: '#a18d83', roughness: 0.58, metalness: 0.1 }),
    darkWood: std('darkWood', { color: '#85766c', roughness: 0.68, metalness: 0.06 }),
    paleWood: std('darkWood', { color: '#b9a999', roughness: 0.75 }),
    fabric: std('fabric', { color: '#a3a292', roughness: 1 }),
    fabricDark: std('fabric', { color: '#6c6e6a', roughness: 1 }),
    bedsheet: std('bedsheet', { color: '#9a978e', roughness: 1 }),
    blanket: std('fabric', { color: '#7c6c66', roughness: 1 }),
    rugLiving: std('rugLiving', { color: '#b3a8a2', roughness: 1 }),
    rugBed: std('rugBed', { color: '#b1b5b9', roughness: 1 }),
    drape: new THREE.MeshStandardMaterial({ color: '#241d1c', roughness: 1, side: THREE.DoubleSide }),
    // hard materials
    metalDark: new THREE.MeshStandardMaterial({ color: '#22262a', roughness: 0.45, metalness: 0.85 }),
    iron: new THREE.MeshStandardMaterial({ color: '#3c4144', roughness: 0.55, metalness: 0.8 }),
    brass: new THREE.MeshStandardMaterial({ color: '#9a7a3c', roughness: 0.32, metalness: 0.9 }),
    gold: new THREE.MeshStandardMaterial({ color: '#b08a3e', roughness: 0.28, metalness: 0.95, emissive: '#3a2a0c', emissiveIntensity: 0.6 }),
    porcelain: new THREE.MeshStandardMaterial({ color: '#b6b1a5', roughness: 0.32, metalness: 0.04 }),
    black: new THREE.MeshStandardMaterial({ color: '#05070a', roughness: 0.95 }),
    soot: new THREE.MeshStandardMaterial({ color: '#080808', roughness: 1 }),
    glassDark: new THREE.MeshStandardMaterial({ color: '#101a20', roughness: 0.08, metalness: 0.9 }),
    mirror: new THREE.MeshStandardMaterial({ color: '#7e949c', roughness: 0.06, metalness: 1 }),
    ember: new THREE.MeshStandardMaterial({ color: '#1a0906', emissive: '#ff5a1e', emissiveIntensity: 2.4, roughness: 1 }),
    paper: new THREE.MeshStandardMaterial({
      map: getTexture('notePaper'),
      color: '#efe6cf',
      roughness: 0.95,
      emissive: '#4a442e',
      emissiveIntensity: 0.32,
      side: THREE.DoubleSide,
    }),
    battery: new THREE.MeshStandardMaterial({ color: '#2d4a40', roughness: 0.4, metalness: 0.5, emissive: '#16302a', emissiveIntensity: 0.6 }),
    bone: new THREE.MeshStandardMaterial({ color: '#b9c6c2', roughness: 0.6 }),
    wax: new THREE.MeshStandardMaterial({ color: '#c9bfa4', roughness: 0.6, emissive: '#3a2a12', emissiveIntensity: 0.5 }),
    soil: new THREE.MeshStandardMaterial({ color: '#1d1a15', roughness: 1 }),
    rope: new THREE.MeshStandardMaterial({ color: '#6c6046', roughness: 1 }),
  }
  return mats
}
