namespace PG.StarWarsGame.LSP.Core.Diagnostics;

/// <summary>The registry. Not an id.</summary>
public static class DiagnosticIds
{
    // ── Values ──
    /// <summary>
    ///     A duration below one second. The engine reads <c>Foo</c> as whole seconds; see <see cref="Other" />.
    /// </summary>
    /// <remarks>
    ///     <para>First paragraph of the remarks.</para>
    ///     <para>Second paragraph, with a value of <c>&lt; 1</c>.</para>
    /// </remarks>
    public static readonly DiagnosticId DurationBelowOneSecond = new(DiagnosticGroup.Values, 7);

    /// <summary>
    ///     No longer raised: it was the <c>Foo</c> rule. Kept so a suppression stays inert.
    /// </summary>
    public static readonly DiagnosticId RetiredRule = new(DiagnosticGroup.Values, 8);

    /// <summary>
    ///     RETIRED in 0.5.0 - never reuse the number. It flagged a thing.
    /// </summary>
    [Obsolete(
        "Deprecated since 0.5.0: no longer emitted.")]
    public static readonly DiagnosticId
        RetiredObsolete = new(DiagnosticGroup.Values, 9);

    public static readonly DiagnosticId Undocumented = new(DiagnosticGroup.References, 1);

    // ── CrossTag ──
    public static readonly DiagnosticId MiniEitherOr = new(DiagnosticGroup.CrossTag, 2);
    public static readonly DiagnosticId MiniFactRule = new(DiagnosticGroup.CrossTag, 3);
}
