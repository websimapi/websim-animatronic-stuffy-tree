import * as THREE from 'three';

export class TreeActor {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.parts = {
            bodySegments: [],
            jaw: null,
            eyes: [],
            lids: [],
            arms: []
        };

        this.materials = {};
        this.blinkTimer = 0;
        this.isBlinking = false;
    }

    async loadTextures() {
        const loader = new THREE.TextureLoader();

        const [furMap, metalMap, eyeMap] = await Promise.all([
            loader.loadAsync('./tree_fur.png'),
            loader.loadAsync('./metal_detail.png'),
            loader.loadAsync('./eye_robot.png')
        ]);

        furMap.wrapS = furMap.wrapT = THREE.RepeatWrapping;
        metalMap.wrapS = metalMap.wrapT = THREE.RepeatWrapping;

        this.materials.fur = new THREE.MeshStandardMaterial({ 
            map: furMap,
            color: 0x2d5c33,
            roughness: 0.8,
            bumpMap: furMap,
            bumpScale: 0.1
        });

        this.materials.metal = new THREE.MeshStandardMaterial({
            map: metalMap,
            color: 0xffaa00,
            metalness: 0.8,
            roughness: 0.2
        });

        this.materials.eye = new THREE.MeshBasicMaterial({
            map: eyeMap,
            color: 0xffffff
        });

        this.materials.mouthInside = new THREE.MeshStandardMaterial({
            color: 0x220000,
            roughness: 0.9
        });
    }

    build() {
        // Base Stand
        const standGeo = new THREE.CylinderGeometry(1.5, 2, 0.5, 32);
        const stand = new THREE.Mesh(standGeo, this.materials.metal);
        stand.position.y = -2;
        this.group.add(stand);

        // Body Segments (The Tree)
        // We'll make 3 overlapping cones that act as the body
        const segmentCount = 3;
        for (let i = 0; i < segmentCount; i++) {
            const scale = 1 - (i * 0.25);
            const height = 1.5;
            const geo = new THREE.ConeGeometry(1.5 * scale, height, 32, 1, true); // Open bottom

            // Add thickness/bottom cap for "stuffy" feel
            const mesh = new THREE.Mesh(geo, this.materials.fur);

            // Pivot group for animation
            const segGroup = new THREE.Group();
            segGroup.position.y = (i * 1.0) - 1.5;

            mesh.position.y = height / 2; // Offset center so pivot is at bottom
            segGroup.add(mesh);

            this.parts.bodySegments.push(segGroup);

            // Parent logic: 0 is root, others attach to previous
            if (i === 0) {
                this.group.add(segGroup);
            } else {
                // Attach to the top of the previous segment mesh (roughly)
                const prev = this.parts.bodySegments[i-1];
                // We actually want to parent them in the scene graph to inherit transforms
                // but for simple swaying code, flat hierarchy with position offset is sometimes easier
                // Let's do proper hierarchy
                prev.children[0].add(segGroup); // Add to the mesh of the previous segment
                segGroup.position.set(0, height * 0.6, 0); // Local offset
            }
        }

        // The Face (Attached to the top segment)
        const headGroup = this.parts.bodySegments[segmentCount-1].children[0];
        this.buildFace(headGroup);

        // Arms (Branches that move)
        this.buildArms(this.parts.bodySegments[1].children[0]);
    }

    buildFace(parent) {
        // Face Container
        const faceGroup = new THREE.Group();
        faceGroup.position.set(0, 0.5, 0.6); // Front of the top cone
        parent.add(faceGroup);

        // Eyes
        const eyeSep = 0.3;
        const eyeGeo = new THREE.SphereGeometry(0.15, 32, 32);

        [-1, 1].forEach(side => {
            const eyeGroup = new THREE.Group();
            eyeGroup.position.set(side * eyeSep, 0, 0);

            // Eyeball
            const eyeMesh = new THREE.Mesh(eyeGeo, this.materials.eye);
            eyeMesh.rotation.y = -Math.PI / 2; // Face forward if texture is side-mapped, or correct mapping
            // Rotate texture to look forward
            eyeMesh.rotation.y = -Math.PI / 2; 
            eyeMesh.rotation.x = 0;

            // Eyelid (Mechanical shutter style)
            const lidGeo = new THREE.SphereGeometry(0.16, 32, 32, 0, Math.PI * 2, 0, Math.PI/2);
            const lidMesh = new THREE.Mesh(lidGeo, this.materials.metal);
            lidMesh.rotation.x = -Math.PI / 2; // Open state

            eyeGroup.add(eyeMesh);
            eyeGroup.add(lidMesh);

            this.parts.eyes.push(eyeMesh);
            this.parts.lids.push(lidMesh);
            faceGroup.add(eyeGroup);
        });

        // Jaw (Nutcracker style)
        const jawGroup = new THREE.Group();
        jawGroup.position.set(0, -0.3, 0.1);

        const jawGeo = new THREE.BoxGeometry(0.4, 0.1, 0.4);
        const jawMesh = new THREE.Mesh(jawGeo, this.materials.metal);
        jawGroup.add(jawMesh);

        // Add a "beard" or lower fluff to the jaw
        const beardGeo = new THREE.ConeGeometry(0.2, 0.4, 4);
        const beardMesh = new THREE.Mesh(beardGeo, this.materials.fur);
        beardMesh.rotation.x = Math.PI;
        beardMesh.position.y = -0.2;
        jawGroup.add(beardMesh);

        this.parts.jaw = jawGroup;
        faceGroup.add(jawGroup);
    }

    buildArms(parent) {
        // Simple cylinder arms
        const armGeo = new THREE.CylinderGeometry(0.05, 0.1, 0.8);
        armGeo.translate(0, 0.4, 0); // Pivot at bottom

        [-1, 1].forEach(side => {
            const arm = new THREE.Mesh(armGeo, this.materials.fur);
            arm.position.set(side * 0.4, 0, 0);
            arm.rotation.z = side * -1; // Stick out
            parent.add(arm);
            this.parts.arms.push(arm);
        });
    }

    update(time, volume) {
        // 1. Idle Sway (Sine wave through segments)
        this.parts.bodySegments.forEach((seg, i) => {
            const speed = 1.5;
            const offset = i * 0.5;
            const angle = Math.sin(time * speed + offset) * 0.05;
            // Add a little X rotation for 3D wobble
            const angleX = Math.cos(time * speed * 0.7 + offset) * 0.03;

            seg.rotation.z = angle;
            seg.rotation.x = angleX;
        });

        // 2. Jaw Sync
        if (this.parts.jaw) {
            // Map volume (0-255) to rotation
            const targetRot = (volume / 255) * 0.8;
            // Smooth lerp
            this.parts.jaw.rotation.x = THREE.MathUtils.lerp(this.parts.jaw.rotation.x, targetRot, 0.2);
        }

        // 3. Eyes (Look at slightly random positions + Blink)
        // Blink logic
        if (!this.isBlinking && Math.random() < 0.01) {
            this.isBlinking = true;
            this.blinkTimer = 0;
        }

        if (this.isBlinking) {
            this.blinkTimer += 0.1;
            const lidState = Math.sin(this.blinkTimer * Math.PI); // 0 -> 1 -> 0

            this.parts.lids.forEach(lid => {
                // Closed is rotation.x = 0, Open is -Math.PI/2
                lid.rotation.x = -Math.PI/2 + (lidState * Math.PI/2);
            });

            if (this.blinkTimer >= 1) {
                this.isBlinking = false;
                this.parts.lids.forEach(lid => lid.rotation.x = -Math.PI/2);
            }
        }

        // 4. Arms (Excitement based on volume)
        this.parts.arms.forEach((arm, i) => {
            const baseRot = (i === 0 ? -1 : 1);
            const excitement = (volume / 255) * 0.5;
            const wave = Math.sin(time * 5) * 0.1;
            arm.rotation.z = baseRot + (baseRot * excitement) + wave;
        });
    }
}