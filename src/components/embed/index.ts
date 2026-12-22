/**
 * Entry components for hand-written MDX pages, keyed by name. Import from this module, with the
 * path relative to the page:
 *
 *   import { XmlTag, LuaFunction, Diagnostic } from '../../../components/embed';
 *
 *   <XmlTag name="Armor_Type" type="GameObjectType" />
 *   <LuaFunction name="FindPlanet" />
 *   <Diagnostic id="aetswg-003-0069" />
 *
 * Each renders the same entry as the generated page and fails the build when the name does not
 * resolve.
 */
export { default as Diagnostic } from './Diagnostic.astro';
export { default as LuaFunction } from './LuaFunction.astro';
export { default as XmlTag } from './XmlTag.astro';
