import * as THREE from 'three';

export class Environment {
    constructor(scene, isDay) {
        this.scene = scene;
        this.locations = {};
        this.interactiveMeshes = [];
        this.particles = null;
        this.birds = [];
        this.floatingScreens = [];
        this.floatingName = null;

        this.butterflies = [];
        this.waterMeshes = [];
        this.boat = null;
        this.seesawPlank = null;
        this.obstacles = []; // { x, z, r } keep-out zones for collision

        this.buildWorld();
        this.setupObstacles();
        this.setupParticles();
        this.createBirds();
        this.createButterflies();
    }

    setupObstacles() {
        this.obstacles = [
            // School buildings (school group at (-18, 0, -55))
            { x: -18, z: -63, r: 14 },
            { x: -4,  z: -62, r: 5 },
            // College (group at (40, 0, -90))
            { x: 40,  z: -98, r: 15 },
            { x: 23,  z: -98, r: 7 },
            // Work (group at (86, 0, -58))
            { x: 86,  z: -66, r: 8 },
            { x: 75,  z: -65, r: 6 },
            // Temple at (-42, 0, 2)
            { x: -42, z: 2,   r: 18 },
            { x: -24, z: 2,   r: 6 },
            { x: -60, z: 2,   r: 6 },
            // River segments
            { x: -50, z: 35, r: 5 },
            { x: -25, z: 25, r: 5 },
            { x: 5,   z: 20, r: 5 },
            { x: 30,  z: 25, r: 5 },
            { x: 55,  z: 18, r: 5 },
        ];
    }

    buildWorld() {
        this.createGround();
        this.createRoad();
        this.createGrassPatches();
        this.createStartArea();
        this.createSchoolScene();
        this.createCollegeScene();
        this.createWorkScene();
        this.createTemple();
        this.createPalmTrees();
        this.createDecoTrees();
        this.createNeemTrees();
        this.createBushes();
        this.createRiver();
        this.createPark();
    }

    // ─── HELPERS ─────────────────────────

    isNearRoad(x, z, threshold) {
        const curve = this.roadCurve;
        if (!curve) return false;
        const samples = 100;
        const t2 = threshold * threshold;
        for (let i = 0; i < samples; i++) {
            const t = i / samples;
            const p = curve.getPoint(t);
            const dx = p.x - x, dz = p.z - z;
            if (dx * dx + dz * dz < t2) return true;
        }
        return false;
    }


    createSignBoard(text, bgColor, textColor, w, h) {
        const canvas = document.createElement('canvas');
        canvas.width = 1024;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        // Rounded background
        const r = 22, sx = 10, sy = 10, sw = 1004, sh = 236;
        ctx.fillStyle = bgColor;
        ctx.beginPath();
        ctx.moveTo(sx + r, sy);
        ctx.lineTo(sx + sw - r, sy);
        ctx.quadraticCurveTo(sx + sw, sy, sx + sw, sy + r);
        ctx.lineTo(sx + sw, sy + sh - r);
        ctx.quadraticCurveTo(sx + sw, sy + sh, sx + sw - r, sy + sh);
        ctx.lineTo(sx + r, sy + sh);
        ctx.quadraticCurveTo(sx, sy + sh, sx, sy + sh - r);
        ctx.lineTo(sx, sy + r);
        ctx.quadraticCurveTo(sx, sy, sx + r, sy);
        ctx.closePath();
        ctx.fill();

        // Premium border
        ctx.strokeStyle = textColor;
        ctx.lineWidth = 4;
        ctx.shadowColor = textColor;
        ctx.shadowBlur = 15;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Premium multi-layer text glow
        ctx.font = '800 120px "Space Grotesk", "Inter", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        [40, 20, 10].forEach(blur => {
            ctx.shadowColor = textColor;
            ctx.shadowBlur = blur;
            ctx.strokeStyle = textColor;
            ctx.lineWidth = blur > 20 ? 4 : 2;
            ctx.strokeText(text, 512, 128);
        });

        // Core white fill inside the neon
        ctx.shadowBlur = 4;
        ctx.shadowColor = '#FFFFFF';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(text, 512, 128);

        const tex = new THREE.CanvasTexture(canvas);
        tex.minFilter = THREE.LinearFilter;
        tex.anisotropy = 8;
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
        return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    }

    createLocationPad(position, color, key, name) {
        const pad = new THREE.Mesh(
            new THREE.CylinderGeometry(5, 5, 0.05, 32),
            new THREE.MeshStandardMaterial({
                color, roughness: 0.3, metalness: 0.6,
                emissive: color, emissiveIntensity: 0.12
            })
        );
        pad.position.copy(position);
        pad.position.y = 0.03;
        pad.receiveShadow = true;
        pad.userData = { isLocation: true, key, name };
        this.scene.add(pad);
        this.interactiveMeshes.push(pad);
        return pad;
    }

    createMarker(position, color) {
        const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5 });
        const marker = new THREE.Group();

        // Large arrow head pointing down
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.6, 8), mat);
        cone.rotation.x = Math.PI;
        cone.castShadow = true;
        marker.add(cone);

        // Arrow stem
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.2, 8), mat);
        stem.position.y = 1.4;
        stem.castShadow = true;
        marker.add(stem);

        // Glow ring at base of arrow
        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.6, 0.06, 8, 24),
            new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, transparent: true, opacity: 0.5 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -0.9;
        marker.add(ring);

        marker.position.copy(position);
        marker.position.y = 8;
        marker.userData = { startY: 8, speed: 2 + Math.random(), offset: Math.random() * Math.PI * 2 };
        this.scene.add(marker);
        return marker;
    }

    // ─── GROUND ──────────────────────────

    createGround() {
        const ground = new THREE.Mesh(
            new THREE.CylinderGeometry(500, 500, 2, 64),
            new THREE.MeshStandardMaterial({ color: 0x5DAE5D, roughness: 0.85 })
        );
        ground.position.y = -1;
        ground.receiveShadow = true;
        this.scene.add(ground);
    }

    // Call AFTER createRoad so we can skip patches near the road
    createGrassPatches() {
        const patchMat = new THREE.MeshStandardMaterial({ color: 0x68C168, roughness: 0.95 });
        let placed = 0, attempts = 0;
        while (placed < 45 && attempts < 300) {
            attempts++;
            const r = 25 + Math.random() * 220;
            const a = Math.random() * Math.PI * 2;
            const x = Math.cos(a) * r;
            const z = Math.sin(a) * r;

            if (this.isNearRoad(x, z, 10)) continue;
            const size = 1.5 + Math.random() * 2.8;
            const patch = new THREE.Mesh(
                new THREE.CylinderGeometry(size, size, 0.08, 14),
                patchMat
            );
            patch.position.set(x, 0.04, z);
            patch.receiveShadow = true;
            this.scene.add(patch);
            placed++;
        }
    }

    // ─── ROAD (smooth curved) ────────────

    createRoad() {
        const roadMat = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.75, metalness: 0.05 });
        const lineMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF, emissive: 0xFFFFFF, emissiveIntensity: 0.15 });
        const edgeMat = new THREE.MeshStandardMaterial({ color: 0xFFD54F, emissive: 0xFFD54F, emissiveIntensity: 0.08, roughness: 0.5 });

        // CLOSED LOOP road — home → school → college → work → back to home
        const waypoints = [
            new THREE.Vector3(0, 0, 5),     // 0: home
            new THREE.Vector3(0, 0, -18),   // 1
            new THREE.Vector3(0, 0, -40),   // 2: school
            new THREE.Vector3(14, 0, -60),  // 3
            new THREE.Vector3(40, 0, -75),  // 4: college
            new THREE.Vector3(66, 0, -60),  // 5
            new THREE.Vector3(80, 0, -40),  // 6: work
            new THREE.Vector3(95, 0, -10),  // 7: northeast curve back
            new THREE.Vector3(80, 0, 8),    // 8
            new THREE.Vector3(45, 0, 12),   // 9
            new THREE.Vector3(15, 0, 8),    // 10: back near home
        ];
        const curve = new THREE.CatmullRomCurve3(waypoints, true, 'catmullrom', 0.5);
        const segments = 200;
        const roadHalfW = 4.2;

        // Build road mesh from curve
        const roadVerts = [];
        const roadUvs = [];
        const roadIdx = [];
        const pts = curve.getSpacedPoints(segments);

        for (let i = 0; i <= segments; i++) {
            const p = pts[i];
            const t = i / segments;
            const tangent = curve.getTangentAt(t).normalize();
            const perp = new THREE.Vector3(-tangent.z, 0, tangent.x);

            const l = p.clone().addScaledVector(perp, -roadHalfW);
            const r = p.clone().addScaledVector(perp, roadHalfW);

            roadVerts.push(l.x, 0.07, l.z, r.x, 0.07, r.z);
            roadUvs.push(0, t * 20, 1, t * 20);

            if (i < segments) {
                const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
                roadIdx.push(a, b, c, b, d, c);
            }
        }

        const roadGeo = new THREE.BufferGeometry();
        roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
        roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
        roadGeo.setIndex(roadIdx);
        roadGeo.computeVertexNormals();

        const road = new THREE.Mesh(roadGeo, roadMat);
        road.receiveShadow = true;
        this.scene.add(road);

        // Sidewalk / curb edges
        [-1, 1].forEach(side => {
            const curbVerts = [];
            const curbIdx = [];
            for (let i = 0; i <= segments; i++) {
                const p = pts[i];
                const t = i / segments;
                const tangent = curve.getTangentAt(t).normalize();
                const perp = new THREE.Vector3(-tangent.z, 0, tangent.x);
                const offset = roadHalfW + 0.1;
                const outerOffset = roadHalfW + 0.55;
                const inner = p.clone().addScaledVector(perp, side * offset);
                const outer = p.clone().addScaledVector(perp, side * outerOffset);
                curbVerts.push(inner.x, 0.12, inner.z, outer.x, 0.08, outer.z);
                if (i < segments) {
                    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
                    curbIdx.push(a, b, c, b, d, c);
                }
            }
            const curbGeo = new THREE.BufferGeometry();
            curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbVerts, 3));
            curbGeo.setIndex(curbIdx);
            curbGeo.computeVertexNormals();
            const curb = new THREE.Mesh(curbGeo, new THREE.MeshStandardMaterial({ color: 0x9E9E9E, roughness: 0.85 }));
            curb.receiveShadow = true;
            this.scene.add(curb);
        });

        // Center dashes along curve
        for (let i = 0; i < segments; i += 4) {
            const t1 = i / segments;
            const t2 = Math.min((i + 1.5) / segments, 1);
            const p1 = curve.getPointAt(t1);
            const p2 = curve.getPointAt(t2);
            const mid = p1.clone().add(p2).multiplyScalar(0.5);
            const dist = p1.distanceTo(p2);
            const angle = Math.atan2(p2.x - p1.x, p2.z - p1.z);

            const dash = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.03, dist), lineMat);
            dash.position.set(mid.x, 0.14, mid.z);
            dash.rotation.y = angle;
            this.scene.add(dash);
        }

        // Yellow edge lines
        [-1, 1].forEach(side => {
            const lineVerts = [];
            const lineIdx = [];
            for (let i = 0; i <= segments; i++) {
                const p = pts[i];
                const t = i / segments;
                const tangent = curve.getTangentAt(t).normalize();
                const perp = new THREE.Vector3(-tangent.z, 0, tangent.x);
                const inner = p.clone().addScaledVector(perp, side * (roadHalfW - 0.15));
                const outer = p.clone().addScaledVector(perp, side * roadHalfW);
                lineVerts.push(inner.x, 0.13, inner.z, outer.x, 0.13, outer.z);
                if (i < segments) {
                    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
                    lineIdx.push(a, b, c, b, d, c);
                }
            }
            const lineGeo = new THREE.BufferGeometry();
            lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
            lineGeo.setIndex(lineIdx);
            lineGeo.computeVertexNormals();
            this.scene.add(new THREE.Mesh(lineGeo, edgeMat));
        });

        // Store curve and location t-values for path following
        this.roadCurve = curve;
        this.roadClosed = true;
        const N = waypoints.length; // 11 (closed loop: i/N maps to waypoint[i])
        this.locationT = {
            home: 0 / N,    // 0       (0, 0, 5)
            school: 2 / N,  // 0.182   (0, 0, -40)
            college: 4 / N, // 0.364   (40, 0, -75)
            work: 6 / N,    // 0.545   (80, 0, -40)
        };
    }

    // ─── START AREA ──────────────────────

    createStartArea() {
        const pad = this.createLocationPad(new THREE.Vector3(0, 0, 5), 0x4CAF50, 'home', 'Home');

        // Floating 3D name + role (this IS the home marker, no arrow needed)
        this.createFloatingName(0, 8, 5);

        this.locations['home'] = { position: new THREE.Vector3(0, 0, 5), pad, marker: null };
    }

    createFloatingName(x, y, z) {
        const W = 2048, H = 512;
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');

        // Premium dark glass backing with rounded corners
        const rx = 60, ry = 30, rw = W - 120, rh = H - 60, cr = 28;
        ctx.fillStyle = 'rgba(6, 15, 8, 0.9)';
        ctx.beginPath();
        ctx.moveTo(rx + cr, ry);
        ctx.lineTo(rx + rw - cr, ry);
        ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + cr);
        ctx.lineTo(rx + rw, ry + rh - cr);
        ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - cr, ry + rh);
        ctx.lineTo(rx + cr, ry + rh);
        ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - cr);
        ctx.lineTo(rx, ry + cr);
        ctx.quadraticCurveTo(rx, ry, rx + cr, ry);
        ctx.closePath();
        ctx.fill();

        // Neon border with glow
        ctx.save();
        ctx.strokeStyle = '#4CAF50';
        ctx.lineWidth = 2.5;
        ctx.shadowColor = '#4CAF50';
        ctx.shadowBlur = 25;
        ctx.stroke();
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.restore();

        // Subtle top highlight line
        ctx.save();
        const grad = ctx.createLinearGradient(rx + 100, ry, rx + rw - 100, ry);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.5, 'rgba(255,255,255,0.15)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(rx + 100, ry + 1);
        ctx.lineTo(rx + rw - 100, ry + 1);
        ctx.stroke();
        ctx.restore();

        // ── NAME — premium neon ──
        ctx.font = '800 130px "Space Grotesk", "Inter", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Reduced neon glow for readability
        const neonColor = '#4CAF50';
        [20, 8].forEach(blur => {
            ctx.shadowColor = neonColor;
            ctx.shadowBlur = blur;
            ctx.strokeStyle = neonColor;
            ctx.lineWidth = blur > 10 ? 3 : 1.5;
            ctx.strokeText('RohithKanna M', W / 2, 185);
        });

        // Core white fill
        ctx.shadowBlur = 2;
        ctx.shadowColor = '#FFFFFF';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('RohithKanna M', W / 2, 185);

        // ── SUBTITLE — green premium ──
        ctx.font = '600 54px "Space Grotesk", "Inter", system-ui, sans-serif';

        const subColor = '#81C784';
        [15, 6].forEach(blur => {
            ctx.shadowColor = subColor;
            ctx.shadowBlur = blur;
            ctx.strokeStyle = subColor;
            ctx.lineWidth = 1.5;
            ctx.strokeText('Full Stack Developer', W / 2, 365);
        });

        ctx.shadowBlur = 1;
        ctx.shadowColor = '#FFFFFF';
        ctx.fillStyle = '#F1F8E9';
        ctx.fillText('Full Stack Developer', W / 2, 365);

        const tex = new THREE.CanvasTexture(canvas);
        tex.minFilter = THREE.LinearFilter;
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
        this.floatingName = new THREE.Mesh(new THREE.PlaneGeometry(16, 4), mat);
        this.floatingName.position.set(x, y, z);
        this.floatingName.userData = { baseY: y };
        this.scene.add(this.floatingName);
    }

    // ─── SCENE 1: SCHOOL ─────────────────

    createSchoolScene() {
        const pos = new THREE.Vector3(0, 0, -40);
        const g = new THREE.Group();

        const wallMat = new THREE.MeshStandardMaterial({ color: 0xFFF3E0, roughness: 0.6 });
        const roofMat = new THREE.MeshStandardMaterial({ color: 0xD32F2F, roughness: 0.5 });
        const winMat = new THREE.MeshStandardMaterial({ color: 0x81D4FA, emissive: 0x81D4FA, emissiveIntensity: 0.15, metalness: 0.3 });
        const doorMat = new THREE.MeshStandardMaterial({ color: 0x5D4037 });
        const accentMat = new THREE.MeshStandardMaterial({ color: 0xBF360C, roughness: 0.5 });

        // Main building — centered on pad
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(22, 8, 10), wallMat);
        bldg.position.set(0, 4, -8);
        bldg.castShadow = true;
        bldg.receiveShadow = true;
        g.add(bldg);

        // Roof
        const roof = new THREE.Mesh(new THREE.BoxGeometry(24, 0.7, 12), roofMat);
        roof.position.set(0, 8.35, -8);
        roof.castShadow = true;
        g.add(roof);

        // Roof parapet edge
        const parapet = new THREE.Mesh(new THREE.BoxGeometry(24.2, 0.4, 0.3), accentMat);
        parapet.position.set(0, 8.9, -2.85);
        g.add(parapet);

        // Floor divider line
        const floorLine = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.12, 0.2), accentMat);
        floorLine.position.set(0, 4, -2.9);
        g.add(floorLine);

        // Windows (2 rows x 6, front face) — layered with clear z-separation
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x795548 });
        for (let row = 0; row < 2; row++) {
            for (let i = -2.5; i <= 2.5; i++) {
                // Frame behind window
                const frame = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.7, 0.06), frameMat);
                frame.position.set(i * 3.2, 2.2 + row * 3.2, -2.94);
                g.add(frame);

                // Window glass in front
                const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 0.06), winMat);
                win.position.set(i * 3.2, 2.2 + row * 3.2, -2.88);
                g.add(win);
            }
        }

        // Door frame behind door
        const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 4.3, 0.06), accentMat);
        doorFrame.position.set(0, 2.15, -2.94);
        g.add(doorFrame);

        // Entrance door in front
        const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.8, 0.06), doorMat);
        door.position.set(0, 1.9, -2.88);
        g.add(door);

        // Entrance steps
        for (let s = 0; s < 3; s++) {
            const step = new THREE.Mesh(
                new THREE.BoxGeometry(4 - s * 0.4, 0.25, 0.8),
                new THREE.MeshStandardMaterial({ color: 0xBDBDBD })
            );
            step.position.set(0, 0.12 + s * 0.25, -2.1 + s * 0.4);
            step.receiveShadow = true;
            g.add(step);
        }

        // ★ SCHOOL NAME BOARD — sign plane clearly in front of backing
        const signBack = new THREE.Mesh(
            new THREE.BoxGeometry(12.5, 2.7, 0.18),
            new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.3, emissive: 0x4CAF50, emissiveIntensity: 0.3 })
        );
        signBack.position.set(0, 10, -2.9);
        signBack.castShadow = true;
        g.add(signBack);

        const schoolSign = this.createSignBoard('SCHOOL', 'rgba(10, 10, 15, 0.95)', '#4CAF50', 12, 2.4);
        schoolSign.position.set(0, 10, -2.78);
        g.add(schoolSign);

        // Side wing (corridor)
        const wing = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 8), wallMat);
        wing.position.set(14, 2.5, -7);
        wing.castShadow = true;
        g.add(wing);
        const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(7, 0.5, 9), roofMat);
        wingRoof.position.set(14, 5.25, -7);
        g.add(wingRoof);

        // Flag pole
        const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.06, 10, 8),
            new THREE.MeshStandardMaterial({ color: 0xCCCCCC, metalness: 0.8 })
        );
        pole.position.set(-13, 5, 2);
        pole.castShadow = true;
        g.add(pole);

        // Flag
        const flagGroup = new THREE.Group();
        [0xFF9933, 0xFFFFFF, 0x138808].forEach((col, fi) => {
            const stripe = new THREE.Mesh(
                new THREE.PlaneGeometry(2.2, 0.5),
                new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide })
            );
            stripe.position.set(1.1, -fi * 0.5 + 0.5, 0);
            flagGroup.add(stripe);
        });
        flagGroup.position.set(-13, 9.5, 2);
        g.add(flagGroup);
        this.schoolFlag = flagGroup;

        // Playground
        const play = new THREE.Mesh(
            new THREE.CylinderGeometry(5, 5, 0.08, 32),
            new THREE.MeshStandardMaterial({ color: 0xE8C87A, roughness: 0.95 })
        );
        play.position.set(-10, 0.05, 3);
        play.receiveShadow = true;
        g.add(play);

        // Compound wall — only far side (away from road)
        const cwMat = new THREE.MeshStandardMaterial({ color: 0xEEDDBB, roughness: 0.7 });
        const farWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.2, 16), cwMat);
        farWall.position.set(-14, 1.1, -8);
        farWall.castShadow = true;
        g.add(farWall);

        // Gate entrance
        const gateMat = new THREE.MeshStandardMaterial({ color: 0x795548 });
        [-2, 2].forEach(gx => {
            const gatePost = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3, 0.4), gateMat);
            gatePost.position.set(gx, 1.5, 9);
            gatePost.castShadow = true;
            g.add(gatePost);
        });
        const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.4, 0.4), gateMat);
        gateBeam.position.set(0, 3.2, 9);
        g.add(gateBeam);

        g.position.set(pos.x - 18, pos.y, pos.z - 15);
        this.scene.add(g);

        const pad = this.createLocationPad(pos, 0x4CAF50, 'school', 'School Life');
        const marker = this.createMarker(pos, 0x4CAF50);
        this.locations['school'] = { position: pos.clone(), pad, marker };
    }

    // ─── SCENE 2: COLLEGE ────────────────

    createCollegeScene() {
        const pos = new THREE.Vector3(40, 0, -75);
        const g = new THREE.Group();

        const wallMat = new THREE.MeshStandardMaterial({ color: 0xECEFF1, roughness: 0.45 });
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x37474F, roughness: 0.4 });
        const accentMat = new THREE.MeshStandardMaterial({ color: 0x1A237E, roughness: 0.4 });
        const glassMat = new THREE.MeshStandardMaterial({
            color: 0x90CAF9, emissive: 0x42A5F5, emissiveIntensity: 0.12,
            metalness: 0.5, roughness: 0.1, transparent: true, opacity: 0.6
        });

        // Main building (3 stories) — centered
        const main = new THREE.Mesh(new THREE.BoxGeometry(26, 11, 12), wallMat);
        main.position.set(0, 5.5, -8);
        main.castShadow = true;
        main.receiveShadow = true;
        g.add(main);

        // Roof slab
        const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(27, 0.5, 13), roofMat);
        roofSlab.position.set(0, 11.25, -8);
        roofSlab.castShadow = true;
        g.add(roofSlab);

        // Glass facade (on wall face)
        const facade = new THREE.Mesh(new THREE.BoxGeometry(26.2, 11.2, 0.08), glassMat);
        facade.position.set(0, 5.5, -1.92);
        g.add(facade);

        // Accent bands between floors (in front of facade)
        for (let f = 0; f < 3; f++) {
            const band = new THREE.Mesh(new THREE.BoxGeometry(26.3, 0.15, 0.06), accentMat);
            band.position.set(0, 1 + f * 3.3, -1.84);
            g.add(band);
        }

        // Windows grid (in front of facade, clear separation)
        const colWinMat = new THREE.MeshStandardMaterial({ color: 0xBBDEFB, emissive: 0x64B5F6, emissiveIntensity: 0.15 });
        for (let row = 0; row < 3; row++) {
            for (let col = -5; col <= 5; col++) {
                const win = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 0.06), colWinMat);
                win.position.set(col * 2.2, 2.5 + row * 3.3, -1.78);
                g.add(win);
            }
        }

        // Entrance portico
        const porticoMat = new THREE.MeshStandardMaterial({ color: 0x455A64, roughness: 0.35 });
        [-3.5, 3.5].forEach(ax => {
            const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 7, 10), porticoMat);
            pillar.position.set(ax, 3.5, 1);
            pillar.castShadow = true;
            g.add(pillar);
        });
        const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(9, 0.5, 4), roofMat);
        porticoRoof.position.set(0, 7.25, 1);
        porticoRoof.castShadow = true;
        g.add(porticoRoof);

        // Entrance door
        const door = new THREE.Mesh(new THREE.BoxGeometry(3, 4.5, 0.2),
            new THREE.MeshStandardMaterial({ color: 0x263238 }));
        door.position.set(0, 2.25, -1.8);
        g.add(door);

        // Steps
        for (let s = 0; s < 4; s++) {
            const step = new THREE.Mesh(
                new THREE.BoxGeometry(8 - s * 0.6, 0.22, 1),
                new THREE.MeshStandardMaterial({ color: 0xBDBDBD })
            );
            step.position.set(0, 0.11 + s * 0.22, -0.5 + s * 0.5);
            step.receiveShadow = true;
            g.add(step);
        }

        // ★ COLLEGE NAME BOARD
        const colSignBack = new THREE.Mesh(
            new THREE.BoxGeometry(14, 2.8, 0.18),
            new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.3, emissive: 0x4CAF50, emissiveIntensity: 0.3 })
        );
        colSignBack.position.set(0, 8.4, 1.0);
        g.add(colSignBack);

        const collegeSign = this.createSignBoard('COLLEGE', 'rgba(10, 10, 15, 0.95)', '#4CAF50', 13, 2.5);
        collegeSign.position.set(0, 8.4, 1.15);
        g.add(collegeSign);

        // Library wing with dome
        const lib = new THREE.Mesh(new THREE.BoxGeometry(10, 7, 10), wallMat);
        lib.position.set(-17, 3.5, -8);
        lib.castShadow = true;
        g.add(lib);

        const dome = new THREE.Mesh(
            new THREE.SphereGeometry(4, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2),
            new THREE.MeshStandardMaterial({ color: 0x5C6BC0, roughness: 0.35, metalness: 0.3 })
        );
        dome.position.set(-17, 7, -8);
        dome.castShadow = true;
        g.add(dome);

        // Library sign
        const libSign = this.createSignBoard('LIBRARY', '#FFFFFF', '#283593', 5, 1.1);
        libSign.position.set(-17, 8, -2.95);
        g.add(libSign);

        // Lamp posts
        [-10, 10].forEach(lx => {
            const lampPole = new THREE.Mesh(
                new THREE.CylinderGeometry(0.06, 0.08, 5.5, 8),
                new THREE.MeshStandardMaterial({ color: 0x37474F, metalness: 0.7 })
            );
            lampPole.position.set(lx, 2.75, 4);
            g.add(lampPole);

            const lampBulb = new THREE.Mesh(
                new THREE.SphereGeometry(0.3, 12, 8),
                new THREE.MeshStandardMaterial({ color: 0xFFF9C4, emissive: 0xFFEB3B, emissiveIntensity: 0.4 })
            );
            lampBulb.position.set(lx, 5.8, 4);
            g.add(lampBulb);
        });

        // Benches in front
        [-6, 6].forEach(bx => {
            const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 0.7),
                new THREE.MeshStandardMaterial({ color: 0x5D4037 }));
            benchSeat.position.set(bx, 0.55, 5);
            g.add(benchSeat);
            [-1, 1].forEach(lx => {
                const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.5),
                    new THREE.MeshStandardMaterial({ color: 0x424242 }));
                leg.position.set(bx + lx, 0.27, 5);
                g.add(leg);
            });
        });

        g.position.set(pos.x, pos.y, pos.z - 15);
        this.scene.add(g);

        const pad = this.createLocationPad(pos, 0x4CAF50, 'college', 'College Life');
        const marker = this.createMarker(pos, 0x4CAF50);
        this.locations['college'] = { position: pos.clone(), pad, marker };
    }

    // ─── SCENE 3: WORK ──────────────────

    createWorkScene() {
        const pos = new THREE.Vector3(80, 0, -40);
        const g = new THREE.Group();

        const darkMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.25, metalness: 0.4 });
        const glassMat = new THREE.MeshStandardMaterial({
            color: 0x80DEEA, emissive: 0x00BCD4, emissiveIntensity: 0.2,
            metalness: 0.6, roughness: 0.1, transparent: true, opacity: 0.55
        });
        const accentMat = new THREE.MeshStandardMaterial({
            color: 0x00BCD4, emissive: 0x00BCD4, emissiveIntensity: 0.3
        });

        // Main tower
        const tower = new THREE.Mesh(new THREE.BoxGeometry(11, 18, 11), darkMat);
        tower.position.set(0, 9, -8);
        tower.castShadow = true;
        tower.receiveShadow = true;
        g.add(tower);

        // Glass curtain wall (layered: strips behind, windows in front)
        for (let floor = 0; floor < 6; floor++) {
            const strip = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.08, 0.06), accentMat);
            strip.position.set(0, 1 + floor * 2.8, -2.42);
            g.add(strip);

            for (let w = -1; w <= 1; w++) {
                const win = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 0.06), glassMat);
                win.position.set(w * 3.2, 2.2 + floor * 2.8, -2.35);
                g.add(win);
            }
        }

        // ★ TECH HUB NAME BOARD (sign in front of backing)
        const workSignBack = new THREE.Mesh(
            new THREE.BoxGeometry(10, 2.6, 0.18),
            new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.3, emissive: 0x4CAF50, emissiveIntensity: 0.3 })
        );
        workSignBack.position.set(0, 18.8, -2.42);
        g.add(workSignBack);

        const workSign = this.createSignBoard('WORK', 'rgba(10, 10, 15, 0.95)', '#4CAF50', 9, 2.3);
        workSign.position.set(0, 18.8, -2.3);
        g.add(workSign);

        // Side building
        const sideBldg = new THREE.Mesh(
            new THREE.BoxGeometry(9, 9, 9),
            new THREE.MeshStandardMaterial({ color: 0x37474F, roughness: 0.3, metalness: 0.35 })
        );
        sideBldg.position.set(-11, 4.5, -7);
        sideBldg.castShadow = true;
        g.add(sideBldg);

        // Floating holographic screens
        const screenMat = new THREE.MeshStandardMaterial({
            color: 0x00FFCC, emissive: 0x00FFCC, emissiveIntensity: 0.55,
            transparent: true, opacity: 0.35, side: THREE.DoubleSide
        });

        [
            { x: 6, y: 7, z: 2, ry: -0.3 },
            { x: -6, y: 9, z: 1, ry: 0.4 },
            { x: 0, y: 11, z: 4, ry: 0 },
            { x: -9, y: 5.5, z: 3, ry: 0.5 },
        ].forEach(sp => {
            const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 2.2), screenMat);
            scr.position.set(sp.x, sp.y, sp.z);
            scr.rotation.y = sp.ry;
            scr.userData = { baseY: sp.y, speed: 1 + Math.random() * 0.5, offset: Math.random() * Math.PI * 2 };
            this.floatingScreens.push(scr);
            g.add(scr);

            // Border frame
            const border = new THREE.Mesh(
                new THREE.BoxGeometry(3.6, 0.04, 0.04),
                new THREE.MeshStandardMaterial({ color: 0x00FFCC, emissive: 0x00FFCC, emissiveIntensity: 0.4 })
            );
            border.position.set(sp.x, sp.y + 1.1, sp.z);
            border.rotation.y = sp.ry;
            g.add(border);
        });

        g.position.set(pos.x + 6, pos.y, pos.z - 18);
        this.scene.add(g);

        const pad = this.createLocationPad(pos, 0x4CAF50, 'work', 'Work & Career');
        const marker = this.createMarker(pos, 0x4CAF50);
        this.locations['work'] = { position: pos.clone(), pad, marker };
    }

    // ─── MADURAI TEMPLE GOPURAM ──────────

    createTemple() {
        const temple = new THREE.Group();

        // Vibrant cartoon colors
        const orange = new THREE.MeshStandardMaterial({ color: 0xFF8F00, roughness: 0.5 });
        const crimson = new THREE.MeshStandardMaterial({ color: 0xC62828, roughness: 0.45 });
        const purple = new THREE.MeshStandardMaterial({ color: 0x6A1B9A, roughness: 0.45 });
        const gold = new THREE.MeshStandardMaterial({ color: 0xFFD600, metalness: 0.8, roughness: 0.15, emissive: 0xFFD600, emissiveIntensity: 0.08 });
        const pink = new THREE.MeshStandardMaterial({ color: 0xE91E63, roughness: 0.4 });
        const white = new THREE.MeshStandardMaterial({ color: 0xFFFDE7, roughness: 0.4 });
        const darkBase = new THREE.MeshStandardMaterial({ color: 0x3E2723 });

        // Foundation
        const platform = new THREE.Mesh(new THREE.BoxGeometry(30, 1.5, 20), orange);
        platform.position.y = 0.75;
        platform.receiveShadow = true;
        platform.castShadow = true;
        temple.add(platform);

        // Steps
        for (let s = 0; s < 4; s++) {
            const step = new THREE.Mesh(
                new THREE.BoxGeometry(12 - s * 1.2, 0.4, 1.8),
                s % 2 === 0 ? white : gold
            );
            step.position.set(0, 0.2 + s * 0.4, 10.5 + s * 0.9);
            temple.add(step);
        }

        // Gopuram base wall
        const baseWall = new THREE.Mesh(new THREE.BoxGeometry(18, 10, 14), orange);
        baseWall.position.y = 6.5;
        baseWall.castShadow = true;
        temple.add(baseWall);

        // Entrance
        const arch = new THREE.Mesh(new THREE.BoxGeometry(5, 7, 1.5), darkBase);
        arch.position.set(0, 5, 7.3);
        temple.add(arch);

        // Entrance frame (layered outward to avoid z-fighting)
        const frame = new THREE.Mesh(new THREE.BoxGeometry(6, 8, 0.3), gold);
        frame.position.set(0, 5.5, 7.65);
        temple.add(frame);
        const frameInner = new THREE.Mesh(new THREE.BoxGeometry(4.8, 6.8, 0.3), darkBase);
        frameInner.position.set(0, 5.1, 7.8);
        temple.add(frameInner);

        // ── GOPURAM TIERS ──
        const tierColors = [crimson, purple, orange, pink, crimson, purple];
        const tiers = [
            { w: 16, h: 4.5, d: 12.5, y: 13.75 },
            { w: 14, h: 4,   d: 11.5, y: 18 },
            { w: 12, h: 3.5, d: 10.5, y: 21.75 },
            { w: 10, h: 3,   d: 9,    y: 25 },
            { w: 7.5,h: 2.5, d: 7.5,  y: 27.75 },
            { w: 5,  h: 2,   d: 6,    y: 30 },
        ];

        tiers.forEach((tier, i) => {
            const tierMesh = new THREE.Mesh(
                new THREE.BoxGeometry(tier.w, tier.h, tier.d),
                tierColors[i]
            );
            tierMesh.position.y = tier.y;
            tierMesh.castShadow = true;
            temple.add(tierMesh);

            // Gold cornice ledge
            const ledge = new THREE.Mesh(
                new THREE.BoxGeometry(tier.w + 1, 0.3, tier.d + 1),
                gold
            );
            ledge.position.y = tier.y + tier.h / 2 + 0.15;
            temple.add(ledge);

            // Front face figures
            const figCount = Math.max(2, Math.floor(tier.w / 2.5));
            for (let f = 0; f < figCount; f++) {
                const fx = ((f / (figCount - 1)) - 0.5) * (tier.w - 2);

                // Pilaster
                const pil = new THREE.Mesh(
                    new THREE.BoxGeometry(0.4, tier.h * 0.65, 0.4),
                    gold
                );
                pil.position.set(fx, tier.y, tier.d / 2 + 0.2);
                temple.add(pil);

                // Idol figure (alternating colors)
                if (f % 2 === 0) {
                    const idol = new THREE.Mesh(
                        new THREE.CylinderGeometry(0.15, 0.1, tier.h * 0.4, 6),
                        f % 4 === 0 ? gold : white
                    );
                    idol.position.set(fx, tier.y + tier.h * 0.1, tier.d / 2 + 0.45);
                    temple.add(idol);
                }
            }
        });

        // ── KALASAM (Golden finial) ──
        const kalasam = new THREE.Group();
        kalasam.add(new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 10), gold));
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 0.8, 10), gold);
        neck.position.y = 0.85;
        kalasam.add(neck);
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3, 8), gold);
        spire.position.y = 2.6;
        kalasam.add(spire);
        const tipBall = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), gold);
        tipBall.position.y = 4.2;
        kalasam.add(tipBall);
        kalasam.position.y = 31.5;
        temple.add(kalasam);

        // ── CORNER MINI TOWERS ──
        [[-7.5, -5.5], [7.5, -5.5], [-7.5, 5.5], [7.5, 5.5]].forEach(([cx, cz]) => {
            const mini = new THREE.Group();
            mini.add((() => { const m = new THREE.Mesh(new THREE.BoxGeometry(3, 6, 3), orange); m.position.y = 4.5; m.castShadow = true; return m; })());
            mini.add((() => { const m = new THREE.Mesh(new THREE.BoxGeometry(2.5, 3, 2.5), crimson); m.position.y = 9; return m; })());
            mini.add((() => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), gold); m.position.y = 10.5; return m; })());
            mini.add((() => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.5, 6), gold); m.position.y = 12; return m; })());
            mini.position.set(cx, 0, cz);
            temple.add(mini);
        });

        // ── MANDAPAM HALLS ──
        this.createMandapam(temple, 18, 0);
        this.createMandapam(temple, -18, 0);

        // ── COMPOUND WALL ──
        [-15.5, 15.5].forEach(wx => {
            const wall = new THREE.Mesh(
                new THREE.BoxGeometry(0.5, 3, 24),
                new THREE.MeshStandardMaterial({ color: 0xFFCC80, roughness: 0.65 })
            );
            wall.position.set(wx, 1.5, -1);
            wall.castShadow = true;
            temple.add(wall);
        });

        // Position away from home area
        temple.position.set(-42, 0, 2);
        this.scene.add(temple);
    }

    createMandapam(parent, x, z) {
        // Platform top is at y=1.5 — all mandapam elements must sit above it
        const Y = 1.5;
        const pillarMat = new THREE.MeshStandardMaterial({ color: 0xFFCC80, roughness: 0.5 });
        const roofMat = new THREE.MeshStandardMaterial({ color: 0xBF360C, roughness: 0.5 });
        const gold = new THREE.MeshStandardMaterial({ color: 0xFFD600, metalness: 0.8, roughness: 0.2 });

        // 6 pillars on top of platform
        [[-2.5, -2], [0, -2], [2.5, -2], [-2.5, 2], [0, 2], [2.5, 2]].forEach(([px, pz]) => {
            const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 0.7), pillarMat);
            base.position.set(x + px, Y + 0.18, z + pz);
            parent.add(base);

            const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 4.5, 10), pillarMat);
            p.position.set(x + px, Y + 2.6, z + pz);
            p.castShadow = true;
            parent.add(p);

            const cap = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.3, 0.65), pillarMat);
            cap.position.set(x + px, Y + 5, z + pz);
            parent.add(cap);
        });

        // Roof
        const roof = new THREE.Mesh(new THREE.BoxGeometry(8, 0.5, 7), roofMat);
        roof.position.set(x, Y + 5.4, z);
        roof.castShadow = true;
        parent.add(roof);

        // Dome
        const dome = new THREE.Mesh(
            new THREE.SphereGeometry(2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
            new THREE.MeshStandardMaterial({ color: 0xFF8F00, roughness: 0.4 })
        );
        dome.position.set(x, Y + 5.7, z);
        parent.add(dome);

        // Finial
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.5, 6), gold);
        fin.position.set(x, Y + 8, z);
        parent.add(fin);
    }

    // ─── PALM TREES ──────────────────────

    createPalmTrees() {
        const positions = [
            [-10, 12], [12, 12], [-16, -18], [16, -28],
            [26, -52], [56, -62], [52, -78], [66, -52],
            [92, -28], [86, -52], [-6, -52], [22, -38],
            [-18, 2], [32, -8], [62, -22],
            // Extra coconut trees spread wide
            [-35, 20], [40, 18], [-28, -45], [70, -20],
            [100, -50], [-40, -60], [55, 5], [-12, -70],
            [95, -15], [25, 15], [-30, -10], [75, -70],
            [45, -95], [-20, -85], [110, -35], [-45, 15],
            [15, -65], [65, 10], [-8, 25], [100, -65],
        ];

        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8D6E63, roughness: 0.9 });
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x43A047, roughness: 0.7 });
        const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x2E7D32, roughness: 0.7 });
        const coconutMat = new THREE.MeshStandardMaterial({ color: 0x3E2723, roughness: 0.6 });

        positions.forEach(([x, z]) => {
            if (this.isNearRoad(x, z, 6)) return;
            const palm = new THREE.Group();
            const h = 7 + Math.random() * 3;

            // Trunk with subtle curve
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.4, h, 10), trunkMat);
            trunk.position.y = h / 2;
            trunk.rotation.z = (Math.random() - 0.5) * 0.14;
            trunk.castShadow = true;
            palm.add(trunk);

            // Canopy ball — solid volume so tree looks full from every angle
            const canopy = new THREE.Mesh(
                new THREE.SphereGeometry(1.4, 10, 8),
                leafDarkMat
            );
            canopy.scale.set(1, 0.65, 1);
            canopy.position.y = h + 0.35;
            canopy.castShadow = true;
            palm.add(canopy);

            // Fronds — thicker curved fronds using cone geometry
            for (let i = 0; i < 8; i++) {
                const la = (i / 8) * Math.PI * 2;
                const frond = new THREE.Mesh(
                    new THREE.ConeGeometry(0.32, 2.6, 5),
                    i % 2 === 0 ? leafMat : leafDarkMat
                );
                frond.position.set(
                    Math.cos(la) * 1.3,
                    h + 0.5,
                    Math.sin(la) * 1.3
                );
                frond.rotation.z = Math.cos(la) * 0.7;
                frond.rotation.x = Math.sin(la) * 0.7;
                frond.rotation.y = la;
                frond.castShadow = true;
                palm.add(frond);
            }

            // Small coconut cluster
            if (Math.random() > 0.4) {
                [0, 0.25, -0.15].forEach((off, i) => {
                    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), coconutMat);
                    coco.position.set(off, h - 0.05 + i * 0.08, 0.15 - i * 0.08);
                    palm.add(coco);
                });
            }

            palm.position.set(x, 0, z);
            this.scene.add(palm);
        });
    }

    // ─── DECO TREES ──────────────────────

    createDecoTrees() {
        const treeMat = new THREE.MeshStandardMaterial({ color: 0x2E7D32, roughness: 0.8 });
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5D4037, roughness: 0.95 });

        for (let i = 0; i < 120; i++) {
            const a = Math.random() * Math.PI * 2;
            const r = 18 + Math.random() * 200;
            const x = Math.cos(a) * r;
            const z = Math.sin(a) * r;

            let skip = false;
            for (const key in this.locations) {
                if (this.locations[key].position.distanceTo(new THREE.Vector3(x, 0, z)) < 10) { skip = true; break; }
            }
            if (!skip && this.isNearRoad(x, z, 6.5)) skip = true;
            if (!skip && new THREE.Vector3(x, 0, z).distanceTo(new THREE.Vector3(-42, 0, 2)) < 28) skip = true;
            if (skip) continue;

            const s = 0.65 + Math.random() * 0.7;
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.5, 8), trunkMat);
            trunk.position.set(x, 1.25 * s, z);
            trunk.scale.setScalar(s);
            trunk.castShadow = true;
            this.scene.add(trunk);

            const leaves = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), treeMat);
            leaves.position.set(x, (1.25 + 2.8) * s, z);
            leaves.scale.setScalar(s);
            leaves.castShadow = true;
            this.scene.add(leaves);
        }
    }

    // ─── BUSHES & PLANTS ─────────────────

    createBushes() {
        const bushMats = [
            new THREE.MeshStandardMaterial({ color: 0x388E3C, roughness: 0.85 }),
            new THREE.MeshStandardMaterial({ color: 0x4CAF50, roughness: 0.85 }),
            new THREE.MeshStandardMaterial({ color: 0x2E7D32, roughness: 0.85 }),
        ];
        const flowerMats = [
            new THREE.MeshStandardMaterial({ color: 0xFFEB3B, roughness: 0.5 }),
            new THREE.MeshStandardMaterial({ color: 0xE91E63, roughness: 0.5 }),
            new THREE.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.5 }),
        ];

        for (let i = 0; i < 150; i++) {
            const a = Math.random() * Math.PI * 2;
            const r = 8 + Math.random() * 220;
            const x = Math.cos(a) * r;
            const z = Math.sin(a) * r;

            let skip = false;
            if (this.isNearRoad(x, z, 5.5)) skip = true;
            if (!skip) {
                for (const key in this.locations) {
                    if (this.locations[key].position.distanceTo(new THREE.Vector3(x, 0, z)) < 7) { skip = true; break; }
                }
            }
            if (skip) continue;

            const s = 0.4 + Math.random() * 0.8;
            const mat = bushMats[Math.floor(Math.random() * bushMats.length)];

            // Bush (cluster of 2-3 spheres)
            const bushCount = 1 + Math.floor(Math.random() * 3);
            for (let b = 0; b < bushCount; b++) {
                const bush = new THREE.Mesh(new THREE.SphereGeometry(0.6 * s, 7, 5), mat);
                bush.position.set(
                    x + (Math.random() - 0.5) * s,
                    0.35 * s,
                    z + (Math.random() - 0.5) * s
                );
                bush.scale.y = 0.7;
                bush.castShadow = true;
                this.scene.add(bush);
            }

            // Occasional flower on top
            if (Math.random() < 0.3) {
                const fMat = flowerMats[Math.floor(Math.random() * flowerMats.length)];
                const flower = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), fMat);
                flower.position.set(x, 0.6 * s + 0.1, z);
                this.scene.add(flower);
            }
        }

        // Rock clusters scattered
        const rockMat = new THREE.MeshStandardMaterial({ color: 0x9E9E9E, roughness: 0.95 });
        for (let i = 0; i < 40; i++) {
            const a = Math.random() * Math.PI * 2;
            const r = 15 + Math.random() * 180;
            const rock = new THREE.Mesh(
                new THREE.DodecahedronGeometry(0.3 + Math.random() * 0.5, 0),
                rockMat
            );
            rock.position.set(Math.cos(a) * r, 0.15, Math.sin(a) * r);
            rock.rotation.set(Math.random(), Math.random(), Math.random());
            rock.castShadow = true;
            this.scene.add(rock);
        }
    }

    // ─── NEEM TREES ─────────────────────

    createNeemTrees() {
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6D4C41, roughness: 0.9 });
        const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1B5E20, roughness: 0.8 });

        const spots = [
            [-28, 18], [22, 22], [-38, -32], [52, -8],
            [-12, -62], [68, -28], [102, -52], [-32, -72],
            [32, -48], [-42, 12], [78, 8], [48, -55],
        ];

        spots.forEach(([x, z]) => {
            if (this.isNearRoad(x, z, 6)) return;
            const tree = new THREE.Group();
            const h = 5 + Math.random() * 3;

            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, h, 8), trunkMat);
            trunk.position.y = h / 2;
            trunk.castShadow = true;
            tree.add(trunk);

            // Wide flat canopy
            const canopy = new THREE.Mesh(new THREE.SphereGeometry(3, 10, 8), canopyMat);
            canopy.position.y = h + 0.8;
            canopy.scale.set(1, 0.55, 1);
            canopy.castShadow = true;
            tree.add(canopy);

            // Secondary blob
            const c2 = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), canopyMat);
            c2.position.set(1.5 * (Math.random() > 0.5 ? 1 : -1), h + 0.3, 1);
            c2.scale.set(1, 0.5, 1);
            c2.castShadow = true;
            tree.add(c2);

            tree.position.set(x, 0, z);
            this.scene.add(tree);
        });
    }

    // ─── RIVER + BOAT ────────────────────

    createRiver() {
        const waterMat = new THREE.MeshStandardMaterial({
            color: 0x1976D2, roughness: 0.05, metalness: 0.35,
            transparent: true, opacity: 0.78, side: THREE.DoubleSide
        });
        const bankMat = new THREE.MeshStandardMaterial({ color: 0x795548, roughness: 0.85 });
        const sandMat = new THREE.MeshStandardMaterial({ color: 0xD7CCC8, roughness: 0.95 });

        const pts = [
            new THREE.Vector3(-50, 0, 35),
            new THREE.Vector3(-25, 0, 25),
            new THREE.Vector3(5, 0, 20),
            new THREE.Vector3(30, 0, 25),
            new THREE.Vector3(55, 0, 18),
        ];

        for (let i = 0; i < pts.length - 1; i++) {
            const s = pts[i], e = pts[i + 1];
            const mid = s.clone().add(e).multiplyScalar(0.5);
            const dist = s.distanceTo(e);
            const angle = Math.atan2(e.x - s.x, e.z - s.z);

            // Animated water plane with subdivisions for wave vertices
            const waterGeo = new THREE.PlaneGeometry(5.5, dist + 5, 8, Math.floor(dist / 1.5));
            waterGeo.rotateX(-Math.PI / 2);
            const water = new THREE.Mesh(waterGeo, waterMat);
            water.position.copy(mid);
            water.position.y = 0.12;
            water.rotation.y = angle;
            water.receiveShadow = true;
            this.scene.add(water);
            this.waterMeshes.push(water);

            // Sandy riverbed (flat, beneath water)
            const bed = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.06, dist + 4.5), sandMat);
            bed.position.copy(mid);
            bed.position.y = 0.02;
            bed.rotation.y = angle;
            bed.receiveShadow = true;
            this.scene.add(bed);

            // Raised earth banks
            [-3, 3].forEach(off => {
                const bank = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, dist + 4), bankMat);
                bank.position.copy(mid);
                bank.position.y = 0.18;
                bank.rotation.y = angle;
                const px = Math.cos(angle) * off;
                const pz = -Math.sin(angle) * off;
                bank.position.x += px;
                bank.position.z += pz;
                bank.castShadow = true;
                this.scene.add(bank);
            });
        }

        // Boat
        this.boat = new THREE.Group();
        const woodMat = new THREE.MeshStandardMaterial({ color: 0x8D6E63, roughness: 0.7 });

        // Hull
        const hull = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 2.8), woodMat);
        hull.position.y = 0.2;
        this.boat.add(hull);

        // Bow (pointed front)
        const bow = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.2, 4), woodMat);
        bow.rotation.x = Math.PI / 2;
        bow.position.set(0, 0.2, 1.8);
        this.boat.add(bow);

        // Seat plank
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.35),
            new THREE.MeshStandardMaterial({ color: 0x5D4037 }));
        seat.position.set(0, 0.45, 0);
        this.boat.add(seat);

        // Oar
        const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.5, 6),
            new THREE.MeshStandardMaterial({ color: 0x4E342E }));
        oar.rotation.z = Math.PI / 5;
        oar.rotation.y = 0.3;
        oar.position.set(0.7, 0.45, 0.3);
        this.boat.add(oar);

        this.boat.position.set(5, 0.08, 20);
        this.boat.rotation.y = 0.4;
        this.scene.add(this.boat);
    }

    // ─── MINI PARK + PLAYGROUND ──────────

    createPark() {
        const pk = new THREE.Group();
        const metalMat = new THREE.MeshStandardMaterial({ color: 0xE53935, roughness: 0.4, metalness: 0.5 });
        const blueMat = new THREE.MeshStandardMaterial({ color: 0x1565C0, roughness: 0.5 });
        const woodMat = new THREE.MeshStandardMaterial({ color: 0x8D6E63, roughness: 0.7 });
        const yellowMat = new THREE.MeshStandardMaterial({ color: 0xFDD835, roughness: 0.5 });

        // ── Swing set ──
        [-1.8, 1.8].forEach(xOff => {
            [-0.4, 0.4].forEach(zOff => {
                const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.5, 6), metalMat);
                leg.position.set(xOff, 1.75, zOff);
                leg.rotation.z = zOff > 0 ? -0.12 : 0.12;
                leg.castShadow = true;
                pk.add(leg);
            });
        });
        const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4, 6), metalMat);
        topBar.rotation.z = Math.PI / 2;
        topBar.position.set(0, 3.4, 0);
        pk.add(topBar);

        [-0.6, 0.6].forEach(xOff => {
            const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2, 4), metalMat);
            chain.position.set(xOff, 2.3, 0);
            pk.add(chain);
            const swingSeat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.25), blueMat);
            swingSeat.position.set(xOff, 1.2, 0);
            pk.add(swingSeat);
        });

        // ── Slide ──
        const slideRamp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 3.2), yellowMat);
        slideRamp.rotation.x = -Math.PI / 7;
        slideRamp.position.set(5, 1.3, 0.3);
        slideRamp.castShadow = true;
        pk.add(slideRamp);

        [-0.35, 0.35].forEach(xOff => {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 3.2), metalMat);
            rail.rotation.x = -Math.PI / 7;
            rail.position.set(5 + xOff, 1.45, 0.3);
            pk.add(rail);
        });

        const slideLadder = new THREE.Group();
        [-0.3, 0.3].forEach(xOff => {
            const side = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.8, 4), metalMat);
            side.position.set(xOff, 1.4, 0);
            slideLadder.add(side);
        });
        for (let r = 0; r < 6; r++) {
            const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 4), metalMat);
            rung.rotation.z = Math.PI / 2;
            rung.position.set(0, 0.3 + r * 0.45, 0);
            slideLadder.add(rung);
        }
        slideLadder.position.set(5, 0, -1.5);
        pk.add(slideLadder);

        // ── Seesaw ──
        const pivot = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 6), metalMat);
        pivot.position.set(-5, 0.3, 0);
        pk.add(pivot);

        this.seesawPlank = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.07, 3.5), woodMat);
        this.seesawPlank.position.set(-5, 0.65, 0);
        pk.add(this.seesawPlank);

        [-1.5, 1.5].forEach(zOff => {
            const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 4), metalMat);
            handle.position.set(-5, 0.85, zOff);
            pk.add(handle);
        });

        // ── Park bench ──
        const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 0.6), woodMat);
        benchSeat.position.set(0, 0.55, 4);
        pk.add(benchSeat);
        const benchBack = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.6, 0.08), woodMat);
        benchBack.position.set(0, 0.9, 4.3);
        pk.add(benchBack);
        [-1, 1].forEach(lx => {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.5),
                new THREE.MeshStandardMaterial({ color: 0x424242 }));
            leg.position.set(lx, 0.27, 4);
            pk.add(leg);
        });

        // ── Park ground (soft green mat) ──
        const parkMat = new THREE.Mesh(
            new THREE.CylinderGeometry(9, 9, 0.06, 32),
            new THREE.MeshStandardMaterial({ color: 0x66BB6A, roughness: 0.95 })
        );
        parkMat.position.y = 0.03;
        parkMat.receiveShadow = true;
        pk.add(parkMat);

        // ── Flower ring around park ──
        const flColors = [0xFF4081, 0xFFEB3B, 0xE040FB, 0xFF6D00, 0x69F0AE];
        for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2;
            const fr = 8.5 + Math.random() * 1;
            const fMat = new THREE.MeshStandardMaterial({
                color: flColors[i % flColors.length], roughness: 0.4
            });
            const flower = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 4), fMat);
            flower.position.set(Math.cos(a) * fr, 0.15, Math.sin(a) * fr);
            pk.add(flower);

            // Stem
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.25, 4),
                new THREE.MeshStandardMaterial({ color: 0x2E7D32 }));
            stem.position.set(Math.cos(a) * fr, 0.06, Math.sin(a) * fr);
            pk.add(stem);
        }

        // Position near school area
        pk.position.set(-18, 0, -25);
        this.scene.add(pk);
    }

    // ─── BUTTERFLIES ─────────────────────

    createButterflies() {
        this.butterflies = [];
        const palette = [0xFF4081, 0xFFEB3B, 0x40C4FF, 0xE040FB, 0x69F0AE];
        const bodyMat = new THREE.MeshBasicMaterial({ color: 0x1A1A1A });

        // Only 5 larger, clearly-shaped butterflies
        const spots = [
            { x: -12, z: -10 },
            { x: 18, z: -25 },
            { x: 30, z: -55 },
            { x: -30, z: 5 },
            { x: 55, z: -25 },
        ];

        spots.forEach((spot, i) => {
            const bf = new THREE.Group();
            const wingMat = new THREE.MeshBasicMaterial({
                color: palette[i], side: THREE.DoubleSide, transparent: true, opacity: 0.92
            });

            // Upper wings (larger, rounded)
            const upperGeo = new THREE.SphereGeometry(0.42, 16, 10);
            const lwu = new THREE.Mesh(upperGeo, wingMat);
            lwu.scale.set(0.95, 0.75, 0.06);
            lwu.position.set(-0.3, 0.08, 0);
            bf.add(lwu);
            const rwu = new THREE.Mesh(upperGeo, wingMat);
            rwu.scale.set(0.95, 0.75, 0.06);
            rwu.position.set(0.3, 0.08, 0);
            bf.add(rwu);

            // Lower wings (smaller, offset down)
            const lowerGeo = new THREE.SphereGeometry(0.28, 12, 8);
            const lwd = new THREE.Mesh(lowerGeo, wingMat);
            lwd.scale.set(0.85, 0.9, 0.06);
            lwd.position.set(-0.22, -0.22, 0);
            bf.add(lwd);
            const rwd = new THREE.Mesh(lowerGeo, wingMat);
            rwd.scale.set(0.85, 0.9, 0.06);
            rwd.position.set(0.22, -0.22, 0);
            bf.add(rwd);

            // Body
            const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.45, 6, 10), bodyMat);
            body.rotation.x = Math.PI / 2;
            bf.add(body);

            // Antennae
            [-0.05, 0.05].forEach(xOff => {
                const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.18, 4), bodyMat);
                ant.position.set(xOff, 0.2, 0.22);
                ant.rotation.x = -0.4;
                bf.add(ant);
            });

            const cx = spot.x, cz = spot.z;
            bf.position.set(cx, 2.5 + Math.random() * 2, cz);

            bf.userData = {
                baseY: bf.position.y,
                radius: 8 + Math.random() * 6,
                speed: 0.35 + Math.random() * 0.35,
                offset: Math.random() * Math.PI * 2,
                centerX: cx, centerZ: cz,
                lwu, rwu, lwd, rwd
            };

            this.butterflies.push(bf);
            this.scene.add(bf);
        });
    }

    // ─── BIRDS ───────────────────────────

    createBirds() {
        const birdMat = new THREE.MeshBasicMaterial({ color: 0x263238, side: THREE.DoubleSide });

        for (let i = 0; i < 10; i++) {
            const bird = new THREE.Group();
            bird.add((() => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 4), birdMat); m.rotation.x = Math.PI / 2; return m; })());

            const lw = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.3), birdMat);
            lw.position.set(-0.65, 0, 0);
            bird.add(lw);
            const rw = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.3), birdMat);
            rw.position.set(0.65, 0, 0);
            bird.add(rw);

            const cx = (Math.random() - 0.5) * 90;
            const cz = (Math.random() - 0.5) * 90 - 15;
            bird.position.set(cx, 20 + Math.random() * 12, cz);
            bird.userData = {
                baseY: bird.position.y,
                radius: 15 + Math.random() * 28,
                speed: 0.2 + Math.random() * 0.3,
                offset: Math.random() * Math.PI * 2,
                centerX: cx, centerZ: cz,
                leftWing: lw, rightWing: rw
            };
            this.birds.push(bird);
            this.scene.add(bird);
        }
    }

    // ─── PARTICLES ───────────────────────

    setupParticles() {
        const count = 500;
        const geo = new THREE.BufferGeometry();
        const pos = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            pos[i * 3] = (Math.random() - 0.5) * 200;
            pos[i * 3 + 1] = Math.random() * 18;
            pos[i * 3 + 2] = (Math.random() - 0.5) * 200;
        }
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

        this.particles = new THREE.Points(geo, new THREE.PointsMaterial({
            color: 0xFFFFFF, size: 0.15, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending
        }));
        this.scene.add(this.particles);
    }

    // ─── THEME ───────────────────────────

    updateTheme(isDay) {
        if (!this.particles) return;
        this.particles.material.opacity = isDay ? 0.4 : 0.85;
        this.particles.material.color.setHex(isDay ? 0xFFFFFF : 0x6C63FF);
    }

    // ─── ANIMATION ───────────────────────

    update(delta) {
        const time = performance.now() * 0.001;

        for (const key in this.locations) {
            const mk = this.locations[key].marker;
            if (!mk) continue;
            mk.position.y = mk.userData.startY + Math.sin(time * mk.userData.speed + mk.userData.offset) * 0.7;
            mk.rotation.y += delta * 1.2;
        }

        if (this.floatingName) {
            this.floatingName.position.y = this.floatingName.userData.baseY + Math.sin(time * 0.7) * 0.5;
            this.floatingName.rotation.y = Math.sin(time * 0.25) * 0.06;
        }

        this.birds.forEach(bird => {
            const d = bird.userData;
            const t = time * d.speed + d.offset;
            bird.position.x = d.centerX + Math.cos(t) * d.radius;
            bird.position.z = d.centerZ + Math.sin(t) * d.radius;
            bird.position.y = d.baseY + Math.sin(t * 2) * 1.5;
            bird.rotation.y = t + Math.PI / 2;
            const flap = Math.sin(time * 6 + d.offset) * 0.35;
            d.leftWing.rotation.z = flap;
            d.rightWing.rotation.z = -flap;
        });

        this.floatingScreens.forEach(scr => {
            scr.position.y = scr.userData.baseY + Math.sin(time * scr.userData.speed + scr.userData.offset) * 0.4;
        });

        if (this.schoolFlag) {
            this.schoolFlag.rotation.y = Math.sin(time * 2.5) * 0.12;
        }

        if (this.particles) {
            this.particles.rotation.y += delta * 0.025;
        }

        // Butterflies (4-wing flap animation)
        this.butterflies.forEach(bf => {
            const d = bf.userData;
            const t = time * d.speed + d.offset;
            bf.position.x = d.centerX + Math.cos(t) * d.radius;
            bf.position.z = d.centerZ + Math.sin(t * 0.7) * d.radius;
            bf.position.y = d.baseY + Math.sin(t * 1.5) * 0.8;
            bf.rotation.y = t + Math.PI / 2;
            const flap = Math.sin(time * 10 + d.offset) * 0.8;
            d.lwu.rotation.y = flap;
            d.rwu.rotation.y = -flap;
            d.lwd.rotation.y = flap * 0.85;
            d.rwd.rotation.y = -flap * 0.85;
        });

        // Water wave animation
        this.waterMeshes.forEach(water => {
            const pos = water.geometry.attributes.position;
            for (let i = 0; i < pos.count; i++) {
                const x = pos.getX(i);
                const z = pos.getZ(i);
                pos.setY(i, Math.sin(time * 2.5 + x * 0.8 + z * 0.5) * 0.06 + Math.sin(time * 1.8 + z * 1.2) * 0.04);
            }
            pos.needsUpdate = true;
            water.geometry.computeVertexNormals();
        });

        // Boat rocking on waves
        if (this.boat) {
            this.boat.rotation.z = Math.sin(time * 1.2) * 0.05;
            this.boat.rotation.x = Math.sin(time * 0.9) * 0.03;
            this.boat.position.y = 0.12 + Math.sin(time * 1.8) * 0.05;
        }

        // Seesaw
        if (this.seesawPlank) {
            this.seesawPlank.rotation.x = Math.sin(time * 1.5) * 0.18;
        }
    }
}
