import * as THREE from 'three';
import { SceneManager } from './src/SceneManager.js';
import { Environment } from './src/Environment.js';
import { Character } from './src/Character.js';
import { InteractionManager } from './src/InteractionManager.js';

class App {
    constructor() {
        this.container = document.getElementById('canvas-container');
        try {
            this.sceneManager = new SceneManager(this.container);
            this.environment = new Environment(this.sceneManager.scene, this.sceneManager.isDay);
            this.character = new Character(this.sceneManager.scene);
            this.init();
        } catch (error) {
            console.error("WebGL failed:", error);
            const loader = document.getElementById('loading');
            loader.innerHTML = `
                <div style="text-align:center;padding:2rem;max-width:500px;">
                    <h2 style="color:#6C63FF;margin-bottom:1rem;font-size:1.8rem;">WebGL Not Supported</h2>
                    <p style="font-size:1rem;line-height:1.6;color:#F0F0FF;margin-bottom:1rem;">Your browser does not support WebGL or hardware acceleration is disabled.</p>
                    <div style="background:rgba(255,100,100,0.08);border:1px solid rgba(255,100,100,0.2);padding:0.8rem;border-radius:10px;font-size:0.8rem;color:#ff8899;">${error.message}</div>
                </div>`;
        }
    }

    init() {
        this.interactionManager = new InteractionManager(
            this.container,
            this.sceneManager.camera,
            this.sceneManager.scene,
            this.character,
            this.environment,
            this.updateUI.bind(this)
        );

        window.addEventListener('resize', this.onResize.bind(this));
        this.setupUI();

        setTimeout(() => {
            const loader = document.getElementById('loading');
            loader.style.opacity = '0';
            setTimeout(() => loader.style.visibility = 'hidden', 1200);
        }, 1800);

        this.clock = new THREE.Clock();
        this._boundTick = this.tick.bind(this);
        this._boundTick();
    }

    setupUI() {
        // Theme toggle
        document.getElementById('theme-toggle').addEventListener('click', () => {
            this.sceneManager.toggleTheme();
            this.environment.updateTheme(this.sceneManager.isDay);
            // isDay=true (day scene) → dark UI | isDay=false (night scene) → dark UI too (no light-mode ever for consistency)
        });

        // Sidebar nav items
        document.querySelectorAll('.nav-items li').forEach(item => {
            item.addEventListener('click', (e) => {
                const key = e.currentTarget.getAttribute('data-target');
                const loc = this.environment.locations[key];
                if (loc) this.interactionManager.moveTo(loc.position, key);
            });
        });
    }

    updateUI(key) {
        document.querySelectorAll('.nav-items li').forEach(li => {
            li.classList.toggle('active', li.getAttribute('data-target') === key);
        });
        document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
        const panel = document.getElementById(`panel-${key}`);
        if (panel) panel.classList.add('active');
    }

    onResize() {
        this.sceneManager.resize();
        this.interactionManager.resize();
    }

    tick() {
        if (!this.clock) return;
        const delta = Math.min(this.clock.getDelta(), 0.1); // clamp to prevent teleport on tab refocus
        if (this.character) this.character.update(delta);
        if (this.environment) this.environment.update(delta);
        if (this.interactionManager) this.interactionManager.update(delta);
        this.sceneManager.render();
        window.requestAnimationFrame(this._boundTick);
    }
}

window.addEventListener('DOMContentLoaded', () => new App());
