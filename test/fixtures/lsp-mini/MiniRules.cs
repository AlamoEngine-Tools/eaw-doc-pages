namespace PG.StarWarsGame.LSP.Xml.Validation.CrossTagRules;

public abstract class MiniRuleBase : IXmlCrossTagRule
{
    protected abstract IReadOnlyList<string> ElementNames { get; }

    protected string FirstTag => "Can_Do_A";
    protected string SecondTag => "Can_Do_B";
}

public sealed class MiniEitherOrRule : MiniRuleBase
{
    protected override IReadOnlyList<string> ElementNames =>
    [
        "combat_bonus_ability",
        "other_ability",
    ];

    private static DiagnosticId Id => DiagnosticIds.MiniEitherOr;
}

public sealed class MiniFactBackedRule : MiniRuleBase
{
    private const string RangeTag = "Heal_Range";

    protected override IReadOnlyList<string> ElementNames => ["heal_ability"];

    public IEnumerable<XmlFact> Evaluate() => [new MiniFact(1)];
}

public sealed class OrphanRule : IXmlCrossTagRule
{
    private const string LoneTag = "Lonely_Tag";
}
