import * as THREE from 'three';

export class Character {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.wheels = [];
        this.speed = 0;
        this.lastPos = new THREE.Vector3();
        this.pedals = null;
        this.trail = null;
        this.trailPoints = [];

        this.buildBicycle();
        this.buildTrail();
        this.buildLights();

        this.group.position.set(0, 0.28, 5);
        this.group.rotation.y = Math.PI; // Face -z (toward road/school)
        this.group.scale.setScalar(1.25); // Scale up for better cartoon visibility
        this.lastPos.copy(this.group.position);
        this.scene.add(this.group);
    }

    // Connect two points with a cylinder
    tube(from, to, r, mat, parent) {
        const dir = new THREE.Vector3().subVectors(to, from);
        const len = dir.length();
        const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
        mesh.position.copy(mid);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        mesh.castShadow = true;
        parent.add(mesh);
        return mesh;
    }

    buildBicycle() {
        // ── PREMIUM MATERIALS ──
        const frameMat = new THREE.MeshStandardMaterial({
            color: 0x1565C0, roughness: 0.25, metalness: 0.7,
            emissive: 0x1565C0, emissiveIntensity: 0.05
        });
        const tireMat  = new THREE.MeshStandardMaterial({ color: 0x2A2A2A, roughness: 0.85 });
        const rimMat   = new THREE.MeshStandardMaterial({ color: 0xE0E0E0, metalness: 0.9, roughness: 0.05 });
        const chromeMat = new THREE.MeshStandardMaterial({ color: 0xF5F5F5, metalness: 0.95, roughness: 0.02 });
        const seatMat  = new THREE.MeshStandardMaterial({ color: 0x1A1A1A, roughness: 0.7 });
        const skinMat  = new THREE.MeshStandardMaterial({ color: 0xF5CBA7, roughness: 0.55 });
        const shirtMat = new THREE.MeshStandardMaterial({
            color: 0xFF1744, roughness: 0.4, metalness: 0.05,
            emissive: 0xFF1744, emissiveIntensity: 0.4
        });
        const pantsMat = new THREE.MeshStandardMaterial({
            color: 0x3949AB, roughness: 0.6,
            emissive: 0x1A237E, emissiveIntensity: 0.2
        });
        const hairMat  = new THREE.MeshStandardMaterial({ color: 0x2A2A4A, roughness: 0.85, emissive: 0x1A1A3A, emissiveIntensity: 0.15 });
        const shoeMat  = new THREE.MeshStandardMaterial({
            color: 0xFFFFFF, roughness: 0.5, metalness: 0.1,
            emissive: 0xFFFFFF, emissiveIntensity: 0.25
        });

        // ── FRAME GEOMETRY ──
        const rearAxle  = new THREE.Vector3(0, 0.72, -1.45);
        const frontAxle = new THREE.Vector3(0, 0.72, 1.45);
        const bb        = new THREE.Vector3(0, 0.72, -0.15);
        const seatTop   = new THREE.Vector3(0, 1.9, -0.68);
        const htTop     = new THREE.Vector3(0, 1.78, 1.12);
        const htBot     = new THREE.Vector3(0, 0.98, 1.18);

        // ═══════════════════
        //  WHEELS
        // ═══════════════════
        const buildWheel = (center) => {
            const wg = new THREE.Group();
            wg.position.copy(center);

            // Tire
            const tire = new THREE.Mesh(new THREE.TorusGeometry(0.70, 0.18, 16, 36), tireMat);
            tire.rotation.y = Math.PI / 2;
            tire.castShadow = true;
            wg.add(tire);

            // Blue accent stripe
            const accentRing = new THREE.Mesh(
                new THREE.TorusGeometry(0.89, 0.028, 12, 36),
                frameMat
            );
            accentRing.rotation.y = Math.PI / 2;
            wg.add(accentRing);

            // Rim
            const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 12, 36), rimMat);
            rim.rotation.y = Math.PI / 2;
            wg.add(rim);

            // Hub
            const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 12), chromeMat);
            hub.rotation.z = Math.PI / 2;
            wg.add(hub);

            // Spokes
            for (let i = 0; i < 16; i++) {
                const a = (i / 16) * Math.PI * 2;
                const spoke = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.012, 0.012, 0.55, 4),
                    rimMat
                );
                spoke.position.set(0, Math.cos(a) * 0.28, Math.sin(a) * 0.28);
                spoke.rotation.x = a;
                wg.add(spoke);
            }

            return wg;
        };

        const rearWheel = buildWheel(rearAxle);
        const frontWheel = buildWheel(frontAxle);
        this.wheels.push(rearWheel, frontWheel);

        // ═══════════════════
        //  DIAMOND FRAME
        // ═══════════════════
        const fg = new THREE.Group();
        const R = 0.05;

        this.tube(bb, seatTop, R, frameMat, fg);
        this.tube(seatTop, htTop, R, frameMat, fg);
        this.tube(bb, htBot, R, frameMat, fg);
        this.tube(bb, rearAxle, R * 0.8, frameMat, fg);
        this.tube(seatTop, rearAxle, R * 0.7, frameMat, fg);
        this.tube(htBot, htTop, R * 1.1, frameMat, fg);
        this.tube(htBot, frontAxle, R * 0.85, chromeMat, fg);

        // Handlebar
        const hbar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 8), chromeMat);
        hbar.rotation.z = Math.PI / 2;
        hbar.position.set(0, htTop.y + 0.06, htTop.z + 0.05);
        hbar.castShadow = true;
        fg.add(hbar);

        // Grips
        [-0.4, 0.4].forEach(x => {
            const g = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 8), seatMat);
            g.rotation.z = Math.PI / 2;
            g.position.set(x, htTop.y + 0.06, htTop.z + 0.05);
            fg.add(g);
        });

        // Saddle
        const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.38), seatMat);
        saddle.position.set(0, seatTop.y + 0.05, seatTop.z);
        saddle.castShadow = true;
        fg.add(saddle);

        // Pedal crank
        this.pedals = new THREE.Group();
        this.pedals.position.copy(bb);

        const crankMat = new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.7 });
        const crankLen = 0.28;

        [1, -1].forEach(side => {
            const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, crankLen, 0.05), crankMat);
            arm.position.set(side * 0.1, side * crankLen / 2, 0);
            this.pedals.add(arm);

            const platform = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.025, 0.08), crankMat);
            platform.position.set(side * 0.1, side * crankLen, 0);
            this.pedals.add(platform);
        });

        const chainring = new THREE.Mesh(
            new THREE.TorusGeometry(0.14, 0.015, 8, 24),
            new THREE.MeshStandardMaterial({ color: 0x666666, metalness: 0.8 })
        );
        chainring.rotation.y = Math.PI / 2;
        this.pedals.add(chainring);

        fg.add(this.pedals);

        // ═══════════════════
        //  CARTOON RIDER
        // ═══════════════════
        this.rider = new THREE.Group();

        const shoulderY = seatTop.y + 0.65;
        const shoulderZ = seatTop.z + 0.52;

        // Torso
        const torsoFrom = new THREE.Vector3(0, seatTop.y + 0.12, seatTop.z + 0.04);
        const torsoTo = new THREE.Vector3(0, shoulderY, shoulderZ);
        const tDir = new THREE.Vector3().subVectors(torsoTo, torsoFrom);
        const tLen = tDir.length();
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, tLen, 10), shirtMat);
        const tMid = torsoFrom.clone().add(torsoTo).multiplyScalar(0.5);
        torso.position.copy(tMid);
        torso.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tDir.clone().normalize());
        torso.castShadow = true;
        this.rider.add(torso);

        // Head
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 18), skinMat);
        head.position.set(0, shoulderY + 0.3, shoulderZ + 0.06);
        head.castShadow = true;
        this.rider.add(head);

        // Hair
        const hair = new THREE.Mesh(
            new THREE.SphereGeometry(0.27, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
            hairMat
        );
        hair.position.set(0, shoulderY + 0.36, shoulderZ + 0.02);
        this.rider.add(hair);

        // Eyes (front of face)
        const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3 });
        [-0.09, 0.09].forEach(xOff => {
            const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), eyeMat);
            eye.position.set(xOff, shoulderY + 0.33, shoulderZ + 0.30);
            this.rider.add(eye);
        });

        // Ears (small spheres on sides)
        [-0.24, 0.24].forEach(xOff => {
            const ear = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), skinMat);
            ear.position.set(xOff, shoulderY + 0.3, shoulderZ + 0.05);
            this.rider.add(ear);
        });

        // Backpack — visible from behind (the camera's usual view)
        const backpackMat = new THREE.MeshStandardMaterial({
            color: 0x263238, roughness: 0.6, metalness: 0.15
        });
        const accentStripMat = new THREE.MeshStandardMaterial({
            color: 0x00D4AA, emissive: 0x00D4AA, emissiveIntensity: 0.25, roughness: 0.4
        });
        const bp = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.18), backpackMat);
        bp.position.set(0, shoulderY - 0.1, shoulderZ - 0.18);
        bp.castShadow = true;
        this.rider.add(bp);
        const bpStripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.02), accentStripMat);
        bpStripe.position.set(0, shoulderY - 0.1, shoulderZ - 0.27);
        this.rider.add(bpStripe);

        // Arms
        const handleY = htTop.y + 0.06;
        const handleZ = htTop.z + 0.05;
        [0.2, -0.2].forEach(xOff => {
            this.tube(
                new THREE.Vector3(xOff, shoulderY - 0.05, shoulderZ),
                new THREE.Vector3(xOff * 1.8, handleY, handleZ),
                0.055, skinMat, this.rider
            );
        });

        // Legs & shoes
        [0.1, -0.1].forEach(xOff => {
            this.tube(
                new THREE.Vector3(xOff, seatTop.y + 0.08, seatTop.z + 0.05),
                new THREE.Vector3(xOff, bb.y + 0.28, bb.z + 0.12),
                0.07, pantsMat, this.rider
            );
            this.tube(
                new THREE.Vector3(xOff, bb.y + 0.28, bb.z + 0.12),
                new THREE.Vector3(xOff, bb.y + 0.02, bb.z),
                0.058, pantsMat, this.rider
            );
            const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.18), shoeMat);
            shoe.position.set(xOff, bb.y - 0.02, bb.z + 0.04);
            this.rider.add(shoe);
        });

        // ── Assemble ──
        this.group.add(rearWheel, frontWheel, fg, this.rider);
        this.rideTime = 0;
    }

    // ═══════════════════
    //  BIKE HEADLIGHT + RIM GLOW (for dark mode visibility)
    // ═══════════════════
    buildLights() {
        // Warm headlight — spotlight cone in front of bike
        this.headlight = new THREE.PointLight(0xFFE8B5, 2.5, 22, 1.4);
        this.headlight.position.set(0, 1.4, 1.6);
        this.group.add(this.headlight);

        // Visible headlight bulb on the bike front
        const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.1, 12, 10),
            new THREE.MeshBasicMaterial({ color: 0xFFF5C8 })
        );
        bulb.position.set(0, 1.4, 1.58);
        this.group.add(bulb);

        // Strong rider halo for night visibility
        this.characterGlow = new THREE.PointLight(0xFFD4A3, 2.5, 10, 1.2);
        this.characterGlow.position.set(0, 2.2, -0.3);
        this.group.add(this.characterGlow);
    }

    // ═══════════════════
    //  MOTION TRAIL VFX
    // ═══════════════════
    buildTrail() {
        const maxPoints = 60;
        const positions = new Float32Array(maxPoints * 3);
        const alphas = new Float32Array(maxPoints);

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));

        const mat = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            vertexShader: `
                attribute float alpha;
                varying float vAlpha;
                void main() {
                    vAlpha = alpha;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = mix(1.0, 5.0, alpha);
                }
            `,
            fragmentShader: `
                varying float vAlpha;
                void main() {
                    float d = length(gl_PointCoord - 0.5) * 2.0;
                    if (d > 1.0) discard;
                    float a = vAlpha * (1.0 - d * d) * 0.6;
                    gl_FragColor = vec4(0.4, 0.6, 1.0, a);
                }
            `
        });

        this.trail = new THREE.Points(geo, mat);
        this.trail.frustumCulled = false;
        this.scene.add(this.trail);
        this.trailIdx = 0;
        this.trailMax = maxPoints;
        this.trailTimer = 0;
    }

    update(delta) {
        const dist = this.group.position.distanceTo(this.lastPos);
        this.speed = dist / Math.max(delta, 0.001);

        if (this.speed > 0.1) {
            this.wheels.forEach(w => { w.rotation.x -= this.speed * delta * 1.8; });
            if (this.pedals) this.pedals.rotation.x -= this.speed * delta * 3;

            this.rideTime += delta * 14;
            this.rider.position.y = Math.sin(this.rideTime) * 0.03;

            // Emit trail particles
            this.trailTimer += delta;
            if (this.trailTimer > 0.03) {
                this.trailTimer = 0;
                const pos = this.trail.geometry.attributes.position;
                const alp = this.trail.geometry.attributes.alpha;
                const idx = this.trailIdx % this.trailMax;
                pos.setXYZ(idx,
                    this.group.position.x + (Math.random() - 0.5) * 0.3,
                    0.15 + Math.random() * 0.3,
                    this.group.position.z + (Math.random() - 0.5) * 0.3
                );
                alp.setX(idx, 1.0);
                pos.needsUpdate = true;
                alp.needsUpdate = true;
                this.trailIdx++;
            }
        } else {
            this.rider.position.y = THREE.MathUtils.lerp(this.rider.position.y, 0, delta * 5);
        }

        // Fade trail
        if (this.trail) {
            const alp = this.trail.geometry.attributes.alpha;
            for (let i = 0; i < this.trailMax; i++) {
                alp.setX(i, Math.max(0, alp.getX(i) - delta * 1.2));
            }
            alp.needsUpdate = true;
        }

        this.lastPos.copy(this.group.position);
    }
}
