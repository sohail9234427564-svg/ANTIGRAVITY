import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// --- CONFIG & STATE ---
const state = {
    scrollProgress: 0,
    currentAppliance: 0, // 0: AC, 1: Fridge, 2: Wash
    morphProgress: 0,
    mouse: { x: 0, y: 0 },
};

// --- SCENE SETUP ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance"
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.getElementById('canvas-container').appendChild(renderer.domElement);

camera.position.z = 5;

// --- LIGHTING ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.2);
scene.add(ambientLight);

const pointLight = new THREE.PointLight(0x00f3ff, 2, 10);
pointLight.position.set(2, 2, 2);
scene.add(pointLight);

const blueLight = new THREE.PointLight(0x7000ff, 2, 10);
blueLight.position.set(-2, -2, 2);
scene.add(blueLight);

// --- PARTICLE MORPHING SYSTEM ---
const particlesCount = 6000;
const particlesGeo = new THREE.BufferGeometry();
const positions = new Float32Array(particlesCount * 3);
const colors = new Float32Array(particlesCount * 3);
const sizes = new Float32Array(particlesCount);

// Target position arrays
const acPositions = new Float32Array(particlesCount * 3);
const fridgePositions = new Float32Array(particlesCount * 3);
const washPositions = new Float32Array(particlesCount * 3);

function getRandomPointInBox(w, h, d) {
    return {
        x: (Math.random() - 0.5) * w,
        y: (Math.random() - 0.5) * h,
        z: (Math.random() - 0.5) * d
    };
}

function getRandomPointInCylinder(r, h) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.sqrt(Math.random()) * r;
    return {
        x: Math.cos(angle) * radius,
        y: (Math.random() - 0.5) * h,
        z: Math.sin(angle) * radius
    };
}

for (let i = 0; i < particlesCount; i++) {
    // AC Shape
    const acPt = getRandomPointInBox(4, 1.2, 0.8);
    acPositions[i * 3] = acPt.x;
    acPositions[i * 3 + 1] = acPt.y;
    acPositions[i * 3 + 2] = acPt.z;

    // Fridge Shape
    const fridgePt = getRandomPointInBox(1.8, 4, 1.8);
    fridgePositions[i * 3] = fridgePt.x;
    fridgePositions[i * 3 + 1] = fridgePt.y;
    fridgePositions[i * 3 + 2] = fridgePt.z;

    // Wash Shape
    if (i < particlesCount * 0.7) {
        const washPt = getRandomPointInBox(2.2, 3, 2.2);
        washPositions[i * 3] = washPt.x;
        washPositions[i * 3 + 1] = washPt.y;
        washPositions[i * 3 + 2] = washPt.z;
    } else {
        const washPt = getRandomPointInCylinder(1.1, 0.8);
        washPositions[i * 3] = washPt.x;
        washPositions[i * 3 + 1] = washPt.y;
        washPositions[i * 3 + 2] = washPt.z + 1;
    }

    positions[i * 3] = (Math.random() - 0.5) * 20;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 20;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 20;

    const mixedColor = new THREE.Color().setHSL(0.5 + Math.random() * 0.1, 1, 0.5);
    colors[i * 3] = mixedColor.r;
    colors[i * 3 + 1] = mixedColor.g;
    colors[i * 3 + 2] = mixedColor.b;
    sizes[i] = Math.random();
}

particlesGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
particlesGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
particlesGeo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

const particlesMat = new THREE.PointsMaterial({
    size: 0.025,
    vertexColors: true,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true
});

const particlesMesh = new THREE.Points(particlesGeo, particlesMat);
scene.add(particlesMesh);

// --- ANIMATION & SCROLL ---
gsap.registerPlugin(ScrollTrigger);

function updateMorph(progress) {
    const posAttr = particlesGeo.attributes.position;
    const time = Date.now() * 0.001;

    let target1, target2, lerpFactor;

    if (progress < 0.33) {
        target1 = acPositions;
        target2 = acPositions;
        lerpFactor = 0;

        // Hero spread
        if (progress < 0.1) {
            const spread = (0.1 - progress) * 20;
            for (let i = 0; i < particlesCount; i++) {
                const noise = Math.sin(time + i) * 0.1;
                posAttr.setXYZ(i,
                    acPositions[i * 3] * (1 + spread) + noise,
                    acPositions[i * 3 + 1] * (1 + spread) + noise,
                    acPositions[i * 3 + 2] * (1 + spread) + noise
                );
            }
        } else {
            for (let i = 0; i < particlesCount; i++) {
                const wave = Math.sin(time + i * 0.1) * 0.05;
                posAttr.setXYZ(i, acPositions[i * 3] + wave, acPositions[i * 3 + 1] + wave, acPositions[i * 3 + 2]);
            }
        }
    }
    else if (progress < 0.66) {
        target1 = acPositions;
        target2 = fridgePositions;
        lerpFactor = (progress - 0.33) / 0.33;
    }
    else {
        target1 = fridgePositions;
        target2 = washPositions;
        lerpFactor = (progress - 0.66) / 0.34;
    }

    if (progress >= 0.33) {
        // Liquid distortion factor
        const distortion = Math.sin(lerpFactor * Math.PI) * 0.5;
        for (let i = 0; i < particlesCount; i++) {
            const noise = Math.sin(time * 2 + i) * distortion;
            const px = THREE.MathUtils.lerp(target1[i * 3], target2[i * 3], lerpFactor) + noise;
            const py = THREE.MathUtils.lerp(target1[i * 3 + 1], target2[i * 3 + 1], lerpFactor) + noise;
            const pz = THREE.MathUtils.lerp(target1[i * 3 + 2], target2[i * 3 + 2], lerpFactor) + noise;
            posAttr.setXYZ(i, px, py, pz);
        }
    }

    posAttr.needsUpdate = true;
    const hue = 0.5 + (progress * 0.2);
    particlesMat.color.setHSL(hue, 0.8, 0.5);
}

// Main Scroll Timeline
const tl = gsap.timeline({
    scrollTrigger: {
        trigger: "body",
        start: "top top",
        end: "bottom bottom",
        scrub: 1,
        onUpdate: (self) => updateMorph(self.progress)
    }
});

// Cursor Interaction (Anti-Gravity Parallax)
window.addEventListener('mousemove', (e) => {
    state.mouse.x = (e.clientX / window.innerWidth) - 0.5;
    state.mouse.y = (e.clientY / window.innerHeight) - 0.5;

    // Slight tilt of the whole particle cloud
    gsap.to(particlesMesh.rotation, {
        y: state.mouse.x * 0.5,
        x: -state.mouse.y * 0.5,
        duration: 2,
        ease: "power2.out"
    });
});

// --- RENDER LOOP ---
function animate() {
    requestAnimationFrame(animate);

    // Constant drift
    particlesMesh.rotation.z += 0.001;

    // Pulse effect
    const time = Date.now() * 0.001;
    particlesMat.size = 0.02 + Math.sin(time * 2) * 0.005;

    renderer.render(scene, camera);
}

// --- RESIZE ---
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();

// --- UI TRIGGERS ---
document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        const target = link.getAttribute('href');
        document.querySelector(target).scrollIntoView({ behavior: 'smooth' });
    });
});

const serviceForm = document.getElementById('service-form');
serviceForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    btn.innerText = "TICKET LAUNCHED 🚀";
    btn.style.background = "var(--accent)";
    btn.style.borderColor = "var(--accent)";
    btn.style.color = "#000";

    setTimeout(() => {
        btn.innerText = "LAUNCH TICKET";
        btn.style.background = "transparent";
        btn.style.borderColor = "var(--primary)";
        btn.style.color = "var(--primary)";
        serviceForm.reset();
    }, 3000);
});
