using PG.StarWarsGame.LSP.Core.Diagnostics;

namespace PG.StarWarsGame.LSP.Xml.Validation.Handlers;

public sealed class MiniHandler : XmlDiagnosticsHandler<MiniFact>
{
    public override DiagnosticId? DefaultId => DiagnosticIds.MiniFactRule;

    public override string ValidationId => "mini-validation";
}
