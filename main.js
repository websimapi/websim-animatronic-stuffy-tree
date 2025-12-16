import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TreeActor } from './TreeActor.js';
import { AudioManager } from './AudioManager.js';

// Setup Scene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050510);
scene.fog = new THREE.FogExp2(0x050510, 0.05);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1, 4);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.2);
scene.add(ambientLight);

const spotLight = new THREE.SpotLight(0xffd700, 20); // Golden spotlight
spotLight.position.set(2, 5, 5);
spotLight.angle = Math.PI / 6;
spotLight.penumbra = 0.5;
spotLight.castShadow = true;
scene.add(spotLight);

const rimLight = new THREE.PointLight(0x0044ff, 10); // Blue rim light for robotic feel
rimLight.position.set(-3, 2, -3);
scene.add(rimLight);

// Floor
const floorGeo = new THREE.PlaneGeometry(20, 20);
const floorMat = new THREE.MeshStandardMaterial({ 
    color: 0x111111, 
    roughness: 0.1, 
    metalness: 0.5 
});
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -2;
floor.receiveShadow = true;
scene.add(floor);

// Snow Particles (Atmosphere)
const snowGeo = new THREE.BufferGeometry();
const snowCount = 1000;
const posArray = new Float32Array(snowCount * 3);
for(let i=0; i<snowCount*3; i++) {
    posArray[i] = (Math.random() - 0.5) * 20;
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
const snowMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.05,
    transparent: true,
    opacity: 0.6
});
const snow = new THREE.Points(snowGeo, snowMat);
scene.add(snow);

// Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 0, 0);
controls.minDistance = 2;
controls.maxDistance = 8;
// Limit vertical rotation to prevent going under the floor
controls.maxPolarAngle = Math.PI / 2 - 0.1;

// Initialize Actors
const audioManager = new AudioManager();
const tree = new TreeActor(scene);

let songBuffer = null;
let talkBuffer = null;

async function init() {
    await tree.loadTextures();
    tree.build();
    
    songBuffer = await audioManager.loadBuffer('./jingle_bells_singing.mp3');
    talkBuffer = await audioManager.loadBuffer('./merry_christmas_speech.mp3');
    
    document.getElementById('loading').style.display = 'none';
}

init();

// UI
document.getElementById('btn-sing').addEventListener('click', () => {
    audioManager.play(songBuffer);
});

document.getElementById('btn-talk').addEventListener('click', () => {
    audioManager.play(talkBuffer);
});

// Resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Loop
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    
    const time = clock.getElapsedTime();
    const volume = audioManager.getVolume();
    
    tree.update(time, volume);
    
    // Animate Snow
    const positions = snow.geometry.attributes.position.array;
    for(let i=1; i<positions.length; i+=3) {
        positions[i] -= 0.02;
        if (positions[i] < -2) positions[i] = 10;
    }
    snow.geometry.attributes.position.needsUpdate = true;
    snow.rotation.y = time * 0.05;

    controls.update();
    renderer.render(scene, camera);
}

animate();