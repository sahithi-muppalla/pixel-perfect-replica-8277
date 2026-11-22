declare module "*.asset.json" {
  const asset: {
    version: number;
    asset_id: string;
    url: string;
    original_filename: string;
    size: number;
    content_type: string;
  };
  export default asset;
}
