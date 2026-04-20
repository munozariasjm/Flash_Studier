import React from 'react';
import Latex from 'react-latex-next';

/**
 * Convert ASCII physics notation to proper Unicode.
 * Handles Greek letters, subscripts, superscripts, and common symbols.
 */

const GREEK_MAP = {
    'alpha': 'α', 'beta': 'β', 'gamma': 'γ', 'delta': 'δ',
    'epsilon': 'ε', 'zeta': 'ζ', 'eta': 'η', 'theta': 'θ',
    'iota': 'ι', 'kappa': 'κ', 'lambda': 'λ', 'mu': 'μ',
    'nu': 'ν', 'xi': 'ξ', 'pi': 'π', 'rho': 'ρ',
    'sigma': 'σ', 'tau': 'τ', 'upsilon': 'υ', 'phi': 'φ',
    'chi': 'χ', 'psi': 'ψ', 'omega': 'ω',
    'Alpha': 'Α', 'Beta': 'Β', 'Gamma': 'Γ', 'Delta': 'Δ',
    'Epsilon': 'Ε', 'Zeta': 'Ζ', 'Eta': 'Η', 'Theta': 'Θ',
    'Lambda': 'Λ', 'Xi': 'Ξ', 'Pi': 'Π', 'Sigma': 'Σ',
    'Tau': 'Τ', 'Phi': 'Φ', 'Psi': 'Ψ', 'Omega': 'Ω'
};

const SUBSCRIPT_MAP = {
    '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
    '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
    'e': 'ₑ', 'a': 'ₐ', 'o': 'ₒ', 'x': 'ₓ',
    'i': 'ᵢ', 'j': 'ⱼ', 'k': 'ₖ', 'n': 'ₙ',
    'p': 'ₚ', 'r': 'ᵣ', 's': 'ₛ', 't': 'ₜ', 'u': 'ᵤ', 'v': 'ᵥ'
};

const SUPERSCRIPT_MAP = {
    '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
    '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
    '+': '⁺', '-': '⁻', '*': '∗'
};

export function renderPhysicsNotation(text) {
    if (!text) return text;

    let result = text;

    // Convert subscript notation: X_Y or X_{YZ}
    result = result.replace(/_\{([^}]+)\}/g, (_, content) => {
        return content.split('').map(c => SUBSCRIPT_MAP[c] || c).join('');
    });

    result = result.replace(/_([a-zA-Z0-9])/g, (_, c) => {
        return SUBSCRIPT_MAP[c] || `_${c}`;
    });

    // Convert superscript notation: X^Y or X^{YZ}
    result = result.replace(/\^\{([^}]+)\}/g, (_, content) => {
        return content.split('').map(c => SUPERSCRIPT_MAP[c] || c).join('');
    });

    result = result.replace(/\^([0-9+\-*])/g, (_, c) => {
        return SUPERSCRIPT_MAP[c] || `^${c}`;
    });

    // Common compound symbols (do before single Greek letters)
    result = result.replace(/\bnu_e\b/g, 'νₑ');
    result = result.replace(/\bnu_mu\b/g, 'ν_μ');
    result = result.replace(/\bnu_tau\b/g, 'ν_τ');
    result = result.replace(/\balpha_s\b/g, 'αₛ');

    // Arrow notation
    result = result.replace(/->/g, '→');

    return <Latex>{result}</Latex>;
}
