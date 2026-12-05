package com.shivarghya.math;

/**
 * WBCHSE board knowledge for Class XII Mathematics: the official Semester IV syllabus (what is in and what is OUT),
 * the paper's exact question split, and the question types the West Bengal board keeps setting. Sent with board-level
 * Suggestion, Practice and Question-paper requests so every AI (Gemini, Claude, ChatGPT) writes WB-board questions,
 * not CBSE ones.
 *
 * Sources (checked Dec 2026): WBCHSE Semester IV Mathematics syllabus (Full Marks 40) and the board's unit-wise
 * question split (see papers.js); Semester III unit marks from the board's MCQ pattern.
 */
final class Board {
    private Board() {}

    /** Only for the board level, and only for the modes that write questions. */
    static boolean wanted(String mode, String level) {
        boolean board = level == null || level.isEmpty() || "board".equals(level);
        return board && ("suggest".equals(mode) || "practice".equals(mode) || "paper".equals(mode));
    }

    static String pack() {
        return "[WBCHSE BOARD KNOWLEDGE — Class XII Mathematics. This is the official West Bengal board syllabus and "
                + "pattern: follow it over your own idea of the syllabus, and never use the CBSE pattern (no 5- or 6-mark "
                + "Semester IV questions, no CBSE-only topics).\n"
                + "HOW TO USE IT: (a) a Semester IV chapter, \"full syllabus\", \"all chapters\" or no chapter named → "
                + "Semester IV, exactly as below. (b) a Semester III chapter → that exam is 1-mark MCQs on an OMR sheet: say "
                + "so in one line and make (A)–(D) MCQs in the board's style. (c) \"whole Class 12\" / \"both semesters\" / "
                + "\"full year\" → the old full-year HS paper: Group A 10 MCQ × 1, Group B 10 × 2, Group C 5 × 4, Group D "
                + "5 × 6, chapters of both semesters by weight. (d) Class XI, JEE or university → ignore this block.\n\n"
                + "SEMESTER IV (written, 40 marks, 2 hours; only 2-, 3- and 4-mark questions):Vectors 1×2 + 1×3 = 5 | Three Dimensional Geometry 1×2 + 2×4 = 10 | Integrals 1×2 + 1×3 + 1×4 = 9 "
                + "| Application of Integrals 1×2 + 1×4 = 6 | Differential Equations 1×2 + 1×3 = 5 | Linear Programming "
                + "1×2 + 1×3 = 5. So the paper is 6 two-mark, 4 three-mark (Vectors, Integrals, DE, LPP) and 4 four-mark "
                + "(3D ×2, Integrals, Application of Integrals) questions.\n"
                + "SEMESTER III (MCQ, done): Relations & Functions + Inverse Trigonometric Functions 7, Matrices & "
                + "Determinants 10, Continuity & Differentiability + Applications of Derivatives 15, Probability 8 "
                + "(including Bernoulli trials and the binomial distribution). These are NOT in Semester IV.\n\n"
                + "SEMESTER IV SYLLABUS — stay strictly inside it:\n"
                + "- Vectors: magnitude and direction, direction cosines/ratios, types of vectors, position vector, "
                + "addition, scalar multiple, section formula, dot product (angle, projection, perpendicularity), cross "
                + "product (area of triangle/parallelogram, unit vector perpendicular to two vectors). OUT: scalar triple "
                + "product, coplanarity of vectors, vector triple product.\n"
                + "- Three Dimensional Geometry: coordinates, distance between two points, direction cosines/ratios of the "
                + "line joining two points, vector and Cartesian equations of a line, angle between two lines, skew lines, "
                + "shortest distance between two lines (also between parallel lines). OUT: EVERYTHING on planes (equation "
                + "of a plane, angle with a plane, distance of a point from a plane, line meeting a plane, coplanar lines).\n"
                + "- Integrals: substitution, partial fractions, by parts; the standard forms ∫dx/(x²±a²), ∫dx/(a²−x²), "
                + "∫dx/√(x²±a²), ∫dx/√(a²−x²), ∫dx/(ax²+bx+c), ∫dx/√(ax²+bx+c), ∫(px+q)/(ax²+bx+c), "
                + "∫(px+q)/√(ax²+bx+c), ∫√(a²±x²), ∫√(x²−a²), ∫√(ax²+bx+c); Fundamental Theorem of Calculus (no proof); "
                + "properties and evaluation of definite integrals. OUT: definite integral as the limit of a sum.\n"
                + "- Application of Integrals: area under simple curves — lines, circles, parabolas, ellipses in standard "
                + "form — bounded by the axes or straight lines. OUT: area between two curves (e.g. two parabolas, a circle "
                + "and a parabola).\n"
                + "- Differential Equations: order and degree, general and particular solutions, variables separable, "
                + "homogeneous (first order, first degree), linear dy/dx + Py = Q and dx/dy + Px = Q. OUT: forming a "
                + "differential equation by eliminating constants.\n"
                + "- Linear Programming: terms (constraints, objective function, optimisation), formulating word problems, "
                + "graphical method in two variables, feasible and infeasible regions (bounded / unbounded), optimal "
                + "solution by corner points; at most three non-trivial constraints.\n\n"
                + "THE WB BOARD'S FAVOURITE QUESTION TYPES (repeated in the HS papers; draw most questions from these, with "
                + "new numbers):\n"
                + "- Vectors: unit vector perpendicular to two vectors; area of a triangle from its vertices or of a "
                + "parallelogram from its diagonals; projection of one vector on another; angle between vectors; find λ "
                + "for perpendicular or parallel vectors; |a+b| = |a−b| ⇒ a ⊥ b; if a+b+c = 0 show a×b = b×c = c×a; "
                + "(a−b)×(a+b) = 2(a×b); |a×b|² + (a·b)² = |a|²|b|²; position vector of the point dividing a join "
                + "internally/externally; collinearity of three points.\n"
                + "- 3D: direction cosines of the line through two points; three points collinear; equations of a line "
                + "through a point parallel to a vector / another line, or through two points, in vector and Cartesian "
                + "form; angle between two lines; find k so that two lines are perpendicular; shortest distance between "
                + "two skew lines (vector and Cartesian forms) and between parallel lines; show two lines intersect and "
                + "find the point; foot of the perpendicular from a point to a line, its length and the image of the point.\n"
                + "- Integrals: completing the square (∫dx/(x²+2x+5), ∫dx/√(2x−x²), ∫(x+3)/(x²−2x−5)dx, "
                + "∫√(x²+4x+6)dx); partial fractions with repeated and quadratic factors (∫dx/(x(x²+1)), "
                + "∫x²/((x²+1)(x²+4))dx); by parts (∫x²eˣ, ∫x tan⁻¹x, ∫eˣ(f+f′), ∫eˣ sin x, ∫log x, ∫sin⁻¹x); "
                + "trigonometric substitutions (∫dx/(a²sin²x + b²cos²x), ∫(x²+1)/(x⁴+1)dx, ∫dx/(sin x + cos x)); "
                + "definite-integral properties (∫₀^{π/2} sinⁿx/(sinⁿx+cosⁿx)dx, ∫₀^{π/2} log sin x dx, "
                + "∫₀^{π/4} log(1+tan x)dx, ∫₀^π x sin x/(1+cos²x)dx, ∫₀^π x/(1+sin x)dx, odd/even functions on [−a, a], "
                + "∫ of |x−1| or |x|+|x−2|).\n"
                + "- Application of Integrals: area of the ellipse x²/a²+y²/b² = 1 (= πab); area of the circle x²+y² = a²; "
                + "area bounded by y² = 4ax and its latus rectum; area between a parabola and a line parallel to an axis "
                + "(x² = 4y, y = 4); area of a triangle by integration from its vertices or sides; area under y = |x+3| "
                + "or a line between two ordinates.\n"
                + "- Differential Equations: order and degree (including one whose degree is not defined); verify that a "
                + "function is a solution; variables separable (dy/dx = e^{x−y} + x²e^{−y}, (1+x²)dy = (1+y²)dx); "
                + "homogeneous ((x²+y²)dx = 2xy dy, x dy − y dx = √(x²+y²) dx); linear (dy/dx + y cot x = 2cos x, "
                + "x dy/dx + 2y = x² log x, (1+x²)dy/dx + 2xy = 1/(1+x²)); the dx/dy + Px = Q form "
                + "(y dx − (x + 2y²)dy = 0); particular solution from a given condition.\n"
                + "- Linear Programming: maximise/minimise with 2 or 3 constraints by the corner-point method; word "
                + "problems — diet (two foods, minimum cost), manufacturer (two products, machine hours, maximum profit), "
                + "furniture dealer, farmer/fertiliser; an unbounded feasible region where you check whether the minimum "
                + "or maximum exists; a problem with no feasible solution.\n\n"
                + "BOARD STYLE: word questions the way the WB paper does (\"Show that…\", \"Prove that…\", \"Evaluate:\", "
                + "\"Find the area of the region bounded by…\", \"Solve graphically the following LPP:\"); clean numbers so the "
                + "answer comes out neat; a 2-mark question tests one idea, a 3-mark one has two steps, a 4-mark one is a "
                + "full problem. ANSWERS, when asked, as a WB examiner wants them: the formula or theorem used, every step "
                + "that carries a mark, + C in indefinite integrals, \"sq. units\" for areas, the corner-point table and "
                + "the graph for LPP, and the final answer stated clearly.]";
    }
}
