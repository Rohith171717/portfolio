import * as THREE from 'three';
import gsap from 'gsap';

export class InteractionManager {
    constructor(container, camera, scene, character, environment, onArriveCallback) {
        this.container = container;
        this.camera = camera;
        this.scene = scene;
        this.character = character;
        this.environment = environment;
        this.onArriveCallback = onArriveCallback;

        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();

        // Ground for click-to-move
        this.groundMesh = null;
        this.scene.children.forEach(c => {
            if (c.geometry && c.geometry.type === 'CylinderGeometry' && c.position.y === -1) {
                this.groundMesh = c;
            }
        });
        this.clickTargets = [...this.environment.interactiveMeshes];
        if (this.groundMesh) this.clickTargets.push(this.groundMesh);

        // Click events
        this.container.addEventListener('mousemove', this.onMouseMove.bind(this));
        this.container.addEventListener('click', this.onClick.bind(this));

        // ── WASD / Arrow keyboard ──
        this.keys = {};
        this.moveSpeed = 16;
        this.currentLocation = 'home';
        window.addEventListener('keydown', (e) => { this.keys[e.key.toLowerCase()] = true; });
        window.addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = false; });

        // ── Mobile joystick ──
        this.joystickActive = false;
        this.joystickDir = new THREE.Vector2(0, 0);
        this.setupJoystick();

        // Camera — balanced isometric: good building view, name visible, ground fills
        this.cameraOffset = new THREE.Vector3(8, 14, 18);
        this.updateCameraFollow(true);
    }

    // ── JOYSTICK SETUP ──────────────────

    setupJoystick() {
        const el = document.getElementById('joystick');
        const knob = document.getElementById('joystick-knob');
        if (!el || !knob) return;

        let cx = 0, cy = 0;
        const maxR = 38;

        const start = () => {
            this.joystickActive = true;
            const rect = el.getBoundingClientRect();
            cx = rect.left + rect.width / 2;
            cy = rect.top + rect.height / 2;
        };

        const move = (e) => {
            if (!this.joystickActive) return;
            e.preventDefault();
            const t = e.touches ? e.touches[0] : e;
            let dx = t.clientX - cx;
            let dy = t.clientY - cy;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d > maxR) { dx = dx / d * maxR; dy = dy / d * maxR; }
            knob.style.transform = `translate(${dx}px, ${dy}px)`;
            this.joystickDir.set(dx / maxR, dy / maxR);
        };

        const end = () => {
            this.joystickActive = false;
            this.joystickDir.set(0, 0);
            knob.style.transform = 'translate(0,0)';
        };

        el.addEventListener('touchstart', start, { passive: true });
        el.addEventListener('touchmove', move, { passive: false });
        el.addEventListener('touchend', end);
        el.addEventListener('touchcancel', end);
    }

    // ── MOUSE EVENTS ────────────────────

    onMouseMove(event) {
        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);
        const hits = this.raycaster.intersectObjects(this.clickTargets);
        if (hits.length > 0 && hits[0].object.userData && hits[0].object.userData.isLocation) {
            document.body.style.cursor = 'pointer';
        } else if (hits.length > 0) {
            document.body.style.cursor = 'crosshair';
        } else {
            document.body.style.cursor = 'default';
        }
    }

    onClick(event) {
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const hits = this.raycaster.intersectObjects(this.clickTargets);
        if (hits.length > 0) {
            const obj = hits[0].object;
            if (obj.userData && obj.userData.isLocation) {
                this.moveTo(hits[0].point, obj.userData.key);
            } else {
                this.moveTo(hits[0].point, null);
            }
        }
    }

    // ── CLICK-TO-MOVE ───────────────────

    findNearestT(pos) {
        const curve = this.environment.roadCurve;
        if (!curve) return 0;
        let closestT = 0, closestDist = Infinity;
        const samples = 200;
        for (let i = 0; i <= samples; i++) {
            const t = i / samples;
            const p = curve.getPoint(t);
            const d = (p.x - pos.x) ** 2 + (p.z - pos.z) ** 2;
            if (d < closestDist) { closestDist = d; closestT = t; }
        }
        return closestT;
    }

    animateAlongCurve(startT, targetT, navKey) {
        const curve = this.environment.roadCurve;
        const closed = this.environment.roadClosed;

        // For closed loops, take the shortest direction around
        let effectiveTarget = targetT;
        if (closed) {
            const direct = targetT - startT;
            const forwardWrap = direct < 0 ? direct + 1 : direct;
            const backwardWrap = direct > 0 ? direct - 1 : direct;
            effectiveTarget = Math.abs(forwardWrap) <= Math.abs(backwardWrap)
                ? startT + forwardWrap
                : startT + backwardWrap;
        }

        const sign = effectiveTarget >= startT ? 1 : -1;
        const arcLen = Math.abs(effectiveTarget - startT) * curve.getLength();
        const duration = Math.max(0.8, arcLen / 20);

        const norm = (t) => closed ? ((t % 1) + 1) % 1 : Math.max(0, Math.min(1, t));

        const obj = { t: startT };
        gsap.killTweensOf(this.character.group.rotation);
        gsap.to(obj, {
            t: effectiveTarget, duration, ease: "power2.inOut",
            onUpdate: () => {
                const tt = norm(obj.t);
                const p = curve.getPoint(tt);
                this.character.group.position.x = p.x;
                this.character.group.position.z = p.z;
                const tan = curve.getTangent(tt).normalize();
                const desired = Math.atan2(sign * tan.x, sign * tan.z);
                let cur = this.character.group.rotation.y;
                let diff = desired - cur;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                this.character.group.rotation.y = cur + diff * 0.25;
                this.currentT = tt;
            },
            onComplete: () => {
                if (navKey && this.onArriveCallback) this.onArriveCallback(navKey);
            }
        });
    }

    moveTo(targetPos, navKey) {
        const curve = this.environment.roadCurve;
        const locT = this.environment.locationT;
        const pos = this.character.group.position;

        gsap.killTweensOf(this.character.group.position);
        gsap.killTweensOf(this.character.group.rotation);

        // ── Follow the curved road for nav clicks ──
        if (navKey && curve && locT && locT[navKey] !== undefined) {
            const targetT = locT[navKey];
            const startT = this.findNearestT(pos);
            const startPoint = curve.getPoint(startT);
            const offRoadDist = Math.hypot(pos.x - startPoint.x, pos.z - startPoint.z);

            if (offRoadDist > 2) {
                // Snap to curve first, then follow curve
                const preDuration = Math.min(0.6, offRoadDist / 18);
                const preAngle = Math.atan2(startPoint.x - pos.x, startPoint.z - pos.z);
                gsap.to(this.character.group.rotation, { y: preAngle, duration: 0.3, ease: "power3.out" });
                gsap.to(pos, {
                    x: startPoint.x, z: startPoint.z,
                    duration: preDuration, ease: "power2.out",
                    onComplete: () => this.animateAlongCurve(startT, targetT, navKey)
                });
            } else {
                this.animateAlongCurve(startT, targetT, navKey);
            }
            return;
        }

        // ── Straight-line fallback for ground clicks ──
        const target = new THREE.Vector3(targetPos.x, 0, targetPos.z);
        const dist = pos.distanceTo(target);
        if (dist < 0.5) {
            if (navKey && this.onArriveCallback) this.onArriveCallback(navKey);
            return;
        }

        const duration = Math.max(0.8, dist / 18);
        const angle = Math.atan2(target.x - pos.x, target.z - pos.z);

        let targetRot = angle;
        let currentRot = this.character.group.rotation.y % (Math.PI * 2);
        this.character.group.rotation.y = currentRot;
        if (Math.abs(currentRot - targetRot) > Math.PI) {
            if (targetRot > currentRot) targetRot -= Math.PI * 2;
            else targetRot += Math.PI * 2;
        }

        gsap.to(this.character.group.rotation, { y: targetRot, duration: 0.45, ease: "power3.out" });
        gsap.to(pos, {
            x: target.x, z: target.z,
            duration, ease: "power2.inOut",
            onComplete: () => {
                if (navKey && this.onArriveCallback) this.onArriveCallback(navKey);
                else if (!navKey && this.onArriveCallback) this.onArriveCallback("none");
            }
        });
    }

    // ── WASD + JOYSTICK MOVEMENT ────────

    updateMovement(delta) {
        const input = new THREE.Vector3();

        // Keyboard
        if (this.keys['w'] || this.keys['arrowup'])    input.z -= 1;
        if (this.keys['s'] || this.keys['arrowdown'])  input.z += 1;
        if (this.keys['a'] || this.keys['arrowleft'])  input.x -= 1;
        if (this.keys['d'] || this.keys['arrowright']) input.x += 1;

        // Joystick
        if (this.joystickActive) {
            input.x += this.joystickDir.x;
            input.z += this.joystickDir.y;
        }

        if (input.length() < 0.1) return;
        input.normalize();

        // Camera-relative directions (so W = forward from camera view)
        const camForward = new THREE.Vector3();
        this.camera.getWorldDirection(camForward);
        camForward.y = 0;
        camForward.normalize();

        const camRight = new THREE.Vector3();
        camRight.crossVectors(camForward, new THREE.Vector3(0, 1, 0)).normalize();

        const moveDir = new THREE.Vector3();
        moveDir.addScaledVector(camRight, input.x);
        moveDir.addScaledVector(camForward, -input.z);
        moveDir.normalize();

        // Cancel any click movement
        gsap.killTweensOf(this.character.group.position);

        // Apply movement with obstacle collision (sliding)
        const pos = this.character.group.position;
        const prevX = pos.x, prevZ = pos.z;
        let newX = prevX + moveDir.x * this.moveSpeed * delta;
        let newZ = prevZ + moveDir.z * this.moveSpeed * delta;

        const obstacles = this.environment.obstacles || [];
        for (const ob of obstacles) {
            const dx = newX - ob.x, dz = newZ - ob.z;
            if (dx * dx + dz * dz < ob.r * ob.r) {
                // Try each axis alone (slide along obstacle)
                const d1x = newX - ob.x, d1z = prevZ - ob.z;
                const d2x = prevX - ob.x, d2z = newZ - ob.z;
                if (d1x * d1x + d1z * d1z >= ob.r * ob.r)      newZ = prevZ;
                else if (d2x * d2x + d2z * d2z >= ob.r * ob.r) newX = prevX;
                else { newX = prevX; newZ = prevZ; }
            }
        }
        pos.x = newX;
        pos.z = newZ;

        // Stay within ground bounds
        const distFromCenter = Math.sqrt(pos.x * pos.x + pos.z * pos.z);
        if (distFromCenter > 480) {
            pos.x = (pos.x / distFromCenter) * 480;
            pos.z = (pos.z / distFromCenter) * 480;
        }

        // Smoothly rotate to face movement direction
        const targetAngle = Math.atan2(moveDir.x, moveDir.z);
        let diff = targetAngle - this.character.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.character.group.rotation.y += diff * 10 * delta;

        // Check location proximity
        this.checkProximity();
    }

    checkProximity() {
        let nearest = null;
        let nearDist = Infinity;

        for (const key in this.environment.locations) {
            const d = this.character.group.position.distanceTo(this.environment.locations[key].position);
            if (d < 6 && d < nearDist) { nearDist = d; nearest = key; }
        }

        if (nearest && nearest !== this.currentLocation) {
            this.currentLocation = nearest;
            if (this.onArriveCallback) this.onArriveCallback(nearest);
        } else if (!nearest && this.currentLocation) {
            this.currentLocation = null;
        }
    }

    // ── CAMERA ──────────────────────────

    updateCameraFollow(instant = false) {
        const targetPos = this.character.group.position.clone().add(this.cameraOffset);
        const lookAt = this.character.group.position.clone().add(new THREE.Vector3(0, 2, 0));

        if (instant) {
            this.camera.position.copy(targetPos);
            this.camera.lookAt(lookAt);
        } else {
            this.camera.position.lerp(targetPos, 0.04);
            const curDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
            const tgtDir = lookAt.clone().sub(this.camera.position).normalize();
            curDir.lerp(tgtDir, 0.06).normalize();
            this.camera.lookAt(this.camera.position.clone().add(curDir));
        }
    }

    resize() {}

    update(delta) {
        this.updateMovement(delta);
        this.updateCameraFollow(false);
    }
}
