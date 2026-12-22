namespace PG.StarWarsGame.LSP.Core.Diagnostics;

public enum DiagnosticGroup
{
    /// <summary>A reference that does not resolve.</summary>
    References = 1,

    /// <summary>Enums.</summary>
    Enums = 2,

    Values = 3,

    CrossTag = 7,
}
