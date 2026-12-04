# Quanta Learn

A visual, step-by-step learning centre for quantum computing beginners.

**Live demo: https://sabitertan.github.io/quanta-learn/**

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

## What's inside
- **10 lessons** (each ends with a quiz; progress is saved in localStorage):
  bits vs qubits · Bloch sphere · superposition & interference · gates as matrices ·
  many qubits / state vector · entanglement · circuit lab · Grover · noise & T1/T2 · error correction
- **Circuit lab** (`#/lab`): place gates on up to 4 qubits, step through with animation, and see
  each qubit's Bloch sphere, the full state vector, the step as a 2ⁿ×2ⁿ matrix, and measurement histograms.
- **Interview prep** (`#/interview`): 10 common questions with model answers linked to lessons.

## How it works
`src/quantum/` is a small state-vector simulator (complex numbers, gates, circuits).
Gates animate by applying a *fraction* of the gate (`gateMatrix(id, t)`), so every animation frame
is a real quantum state. Qubit order: q0 is the left-most bit in a ket (Qiskit uses the reverse).
