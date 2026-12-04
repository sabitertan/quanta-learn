import { FC } from 'react';
import { QuizQuestion } from '../components/Quiz';
import { BitsVsQubits, BlochLesson, SuperpositionLesson, quizBits, quizBloch, quizSuperposition } from './basics';
import { CircuitLesson, EntanglementLesson, quizCircuits, quizEntanglement } from './entanglement';
import { GatesLesson, RegisterLesson, quizGates, quizRegister } from './gatesAndRegisters';
import { GroverLesson, quizGrover } from './grover';
import { ErrorCorrectionLesson, NoiseLesson, quizErrorCorrection, quizNoise } from './hardware';

export type Accent = 'lime' | 'blue' | 'purple' | 'red';

export interface Lesson {
  id: string;
  title: string;
  tag: string;
  accent: Accent;
  summary: string;
  minutes: number;
  Component: FC;
  quiz: QuizQuestion[];
}

export const LESSONS: Lesson[] = [
  { id: 'qubits', title: 'Bits vs. qubits', tag: 'Basics', accent: 'blue', minutes: 6, summary: 'Amplitudes, probabilities and what “measuring” really does.', Component: BitsVsQubits, quiz: quizBits },
  { id: 'bloch', title: 'The Bloch sphere', tag: 'Basics', accent: 'blue', minutes: 6, summary: 'Every qubit state is a point on a globe. Meet phase.', Component: BlochLesson, quiz: quizBloch },
  { id: 'superposition', title: 'Superposition & interference', tag: 'Basics', accent: 'blue', minutes: 8, summary: 'The Hadamard gate, many shots, and amplitudes that cancel.', Component: SuperpositionLesson, quiz: quizSuperposition },
  { id: 'gates', title: 'Gates are matrices', tag: 'Gates', accent: 'lime', minutes: 8, summary: 'X, Y, Z, H, S, T as rotations and as matrix × vector.', Component: GatesLesson, quiz: quizGates },
  { id: 'registers', title: 'Many qubits, one vector', tag: 'Gates', accent: 'lime', minutes: 8, summary: 'Tensor products, 2ⁿ growth, and why 50 qubits is hard to simulate.', Component: RegisterLesson, quiz: quizRegister },
  { id: 'entanglement', title: 'Entanglement & Bell states', tag: 'Circuits', accent: 'lime', minutes: 8, summary: 'H + CNOT, perfect correlations, and vanishing Bloch arrows.', Component: EntanglementLesson, quiz: quizEntanglement },
  { id: 'circuits', title: 'Circuit lab', tag: 'Circuits', accent: 'lime', minutes: 10, summary: 'Build, step through and run your own circuits.', Component: CircuitLesson, quiz: quizCircuits },
  { id: 'grover', title: "Grover's search", tag: 'Algorithms', accent: 'purple', minutes: 8, summary: 'Where the √N speed-up comes from: amplitude amplification.', Component: GroverLesson, quiz: quizGrover },
  { id: 'noise', title: 'Noise, T1/T2 & hardware', tag: 'Hardware', accent: 'red', minutes: 8, summary: 'Decoherence, noise reduction and comparing qubit technologies.', Component: NoiseLesson, quiz: quizNoise },
  { id: 'qec', title: 'Error correction', tag: 'Hardware', accent: 'red', minutes: 7, summary: 'Turning many noisy qubits into one stable logical qubit.', Component: ErrorCorrectionLesson, quiz: quizErrorCorrection },
];

export const lessonById = (id: string) => LESSONS.find((l) => l.id === id);
