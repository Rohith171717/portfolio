import * as THREE from 'three';
import gsap from 'gsap';

export class SceneManager {
    constructor(container) {
        this.container = container;
        this.isDay = true;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x87CEEB);
        this.scene.fog = new THREE.FogExp2(0xA8D8EA, 0.0015);

        this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.set(0, 12, 25);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.container.appendChild(this.renderer.domElement);

        this.setupLights();
    }

    setupLights() {
        // Rich ambient for cartoon vibrancy
        this.ambientLight = new THREE.AmbientLight(0xFFFFFF, 0.75);
        this.scene.add(this.ambientLight);

        // Main sun — warm golden light
        this.dirLight = new THREE.DirectionalLight(0xFFF8E7, 1.4);
        this.dirLight.position.set(60, 120, 60);
        this.dirLight.castShadow = true;
        this.dirLight.shadow.mapSize.width = 4096;
        this.dirLight.shadow.mapSize.height = 4096;
        const d = 120;
        this.dirLight.shadow.camera.left = -d;
        this.dirLight.shadow.camera.right = d;
        this.dirLight.shadow.camera.top = d;
        this.dirLight.shadow.camera.bottom = -d;
        this.dirLight.shadow.camera.near = 0.5;
        this.dirLight.shadow.camera.far = 500;
        this.dirLight.shadow.bias = -0.0003;
        this.dirLight.shadow.normalBias = 0.02;
        this.scene.add(this.dirLight);

        // Sky hemisphere — blue sky + green ground bounce
        this.hemiLight = new THREE.HemisphereLight(0x88CCFF, 0x446633, 0.5);
        this.hemiLight.position.set(0, 80, 0);
        this.scene.add(this.hemiLight);

        // Subtle rim/fill from behind for depth
        const fillLight = new THREE.DirectionalLight(0xCCDDFF, 0.25);
        fillLight.position.set(-40, 30, -60);
        this.scene.add(fillLight);
    }

    toggleTheme() {
        this.isDay = !this.isDay;

        const sky  = this.isDay ? 0x87CEEB : 0x0F0F28;
        const fog  = this.isDay ? 0xA8D8EA : 0x0F0F28;
        const dir  = this.isDay ? 0xFFF8E7 : 0x4466AA;
        const amb  = this.isDay ? 0xFFFFFF : 0x1A1A3A;
        const ambI = this.isDay ? 0.75 : 0.25;
        const dirI = this.isDay ? 1.4  : 0.45;
        const expo = this.isDay ? 1.2  : 0.75;

        const anim = (obj, hex) => {
            const c = new THREE.Color(hex);
            gsap.to(obj, { r: c.r, g: c.g, b: c.b, duration: 2.5, ease: "power2.inOut" });
        };

        anim(this.scene.background, sky);
        anim(this.scene.fog.color, fog);
        anim(this.dirLight.color, dir);
        anim(this.ambientLight.color, amb);
        gsap.to(this.ambientLight, { intensity: ambI, duration: 2.5 });
        gsap.to(this.dirLight, { intensity: dirI, duration: 2.5 });
        gsap.to(this.renderer, { toneMappingExposure: expo, duration: 2.5 });
    }

    resize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    update(delta) {}

    render() {
        this.renderer.render(this.scene, this.camera);
    }
}
