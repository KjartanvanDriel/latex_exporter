export const DEFAULT_TEMPLATE = `\\documentclass[11pt,a4paper]{article}

% Typography and encoding
\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage{lmodern}

% Page layout
\\usepackage[margin=1in]{geometry}

% Required packages
\\usepackage{hyperref}
\\usepackage{graphicx}
\\usepackage{minted}
\\usepackage[normalem]{ulem}
\\usepackage{soul}

% Hyperref configuration
\\hypersetup{
    colorlinks=true,
    linkcolor=blue,
    urlcolor=blue
}

% Minted configuration
\\usemintedstyle{default}

\\begin{document}
`;
