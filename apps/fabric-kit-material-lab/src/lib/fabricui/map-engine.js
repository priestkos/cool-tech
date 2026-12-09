import { ClothDrop } from "./cloth-drop";
import { Dither } from "./dither";

// text that goes into HTML (the title and places can come from data)
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/*
 * map-engine.js — a folded map (see map.css). Needs cloth-drop.js.
 *
 *   const map = new FoldMap(el, { onChange: open => … });
 *   map.open(); map.close();          // unfold / fold back up
 *
 * One sheet of cloth folded like a walking map: rolled in thirds, then in
 * half, with a cover printed on the back. Click the packet and it opens a
 * fold at a time (ClothDrop fold), lies flat and hands off to the live map.
 * On the map, the pin is a drop you drag (goo): it chases your finger with a
 * little give, stretches along its speed, leans into the turn, and lands
 * with a squash and a wobble. Drop it near a place and it hops onto it, and
 * the place's card pops out above it as cloth. Arrow keys hop it place to
 * place. The city itself is a light 1-bit dithered relief.
 */
export class FoldMap {
  static W = 600;
  static H = 400;
  static KM = 26;                       // px per km
  // San Francisco, projected onto the sheet (26 px per km, north up). The
  // city's own outline (its neighbourhoods, from Code for Germany's
  // click_that_hood), plus what's past its edges: the land south of the county
  // line, the Marin headlands across the Golden Gate, and Alcatraz.
  static LAND = [
    [199.1,156.1,198.5,156.8,191.5,157.3,192.2,168.1,179.8,168.8,180.1,174.1,150.6,176.1,151.0,179.6,141.0,179.2,141.9,192.8,132.6,193.2,132.2,186.6,129.3,183.2,129.6,181.1,128.5,179.7,129.4,179.2,129.6,177.7,129.0,175.7,131.2,174.7,131.8,171.1,132.8,170.9,134.2,168.1,133.7,167.0,135.0,168.0,135.5,166.4,136.9,166.6,137.0,165.7,140.3,165.0,141.9,162.8,144.5,161.1,148.9,155.3,155.0,155.8,161.0,154.9,163.7,153.8,170.6,157.9,174.6,156.3,174.9,155.4,176.4,157.1,180.0,156.5,182.8,154.9,186.0,151.6,187.9,152.1,190.5,151.3,191.6,151.7,194.2,148.6,200.0,152.1,200.1,154.9],
    [284.4,105.6,294.2,104.0,294.1,102.2,290.8,102.6,294.1,101.8,294.3,100.6,294.8,101.6,294.1,100.5,297.8,99.7,294.8,100.7,294.9,101.5,298.0,101.0,295.1,101.6,309.5,99.4,314.2,98.4,314.5,97.6,315.2,97.9,314.6,97.6,314.3,98.5,309.5,99.0,310.2,101.4,313.1,101.0,313.6,101.8,316.2,101.4,314.3,101.7,313.6,101.9,314.3,105.0,316.8,104.6,317.4,104.0,316.8,104.2,317.1,102.2,317.9,103.8,316.9,96.7,317.5,96.6,318.1,100.4,319.6,100.3,318.9,95.2,319.8,95.1,320.8,100.1,322.2,99.7,321.5,94.8,322.6,94.6,323.3,98.6,326.9,97.0,329.7,97.8,328.5,96.3,327.4,96.5,329.1,95.9,328.6,96.2,332.9,102.5,337.0,128.1,284.7,136.4,282.1,116.6,279.2,115.6,278.2,113.5,278.8,110.1,280.6,108.4,280.4,103.1,282.0,102.9,281.7,101.1,283.6,99.6,297.8,97.6,300.2,95.9,299.1,97.7,294.7,98.3,294.4,98.7,295.4,98.9,293.9,99.3,293.7,98.7,292.1,99.1,288.0,100.8,289.4,101.4,288.4,101.7,288.0,101.0,287.9,101.8,287.3,101.3,287.5,102.0,287.2,101.3,285.4,101.8,286.9,102.4,284.0,102.4,284.5,105.6,283.9,102.3,282.7,102.7,283.3,105.9],
    [284.4,158.0,282.5,145.3,285.7,144.7,284.7,136.4,287.2,136.0,337.0,128.1,340.4,149.1],
    [348.9,153.2,341.3,154.4,337.9,133.6,368.0,128.7,370.8,145.9,371.4,149.7],
    [248.3,152.8,267.2,148.2,282.5,145.3,284.8,160.7,282.4,163.6,283.0,166.5,283.7,170.2,283.1,172.1,264.0,175.1,256.8,175.4,256.0,159.2,248.4,159.5],
    [371.1,149.7,375.1,149.0,377.3,162.4,378.1,162.3,340.7,199.4,335.9,169.1,343.5,167.8,341.3,154.4],
    [298.1,362.3,303.9,351.6,312.0,339.1,312.7,336.8,326.9,318.1,339.0,319.0,347.8,317.4,357.2,317.4,376.2,308.3,383.6,321.8,389.0,339.7,366.4,347.3,337.7,355.1,337.9,352.6,332.7,351.5,332.5,353.9,330.9,356.2,331.9,356.7,331.2,361.6,331.8,364.6,320.4,361.8,316.8,366.8,314.7,372.1],
    [326.9,318.1,322.9,316.6,317.7,316.7,314.1,318.3,310.1,318.1,324.0,310.2,330.8,304.9,334.9,299.9,336.7,294.6,334.9,271.7,345.4,270.8,374.2,270.2,378.3,268.1,383.3,267.3,380.3,279.2,374.8,288.2,373.2,295.4,373.0,299.3,374.4,306.4,376.2,308.3,357.2,317.4,347.8,317.4,339.0,319.0],
    [340.7,199.4,331.3,208.9,309.2,210.6,308.9,208.9,307.1,206.7,304.0,187.9,285.2,191.0,282.5,175.0,283.7,170.2,282.4,163.6,284.8,160.7,284.4,158.0,340.4,149.1,343.5,167.8,335.9,169.1],
    [371.5,149.6,368.0,128.7,379.1,126.9,380.0,133.5,382.3,147.9],
    [367.2,93.1,366.6,91.8,364.7,93.1,364.4,92.3,366.6,91.8,365.8,89.1,368.3,88.0,372.0,88.6,374.2,95.8,372.0,88.7,367.7,88.3,371.9,88.8,368.2,88.6,368.5,92.6,372.7,93.0,372.6,93.6,368.5,92.7,369.2,94.2,370.0,96.0,372.6,96.7,372.7,97.3,373.1,96.8,373.1,97.5,373.5,96.9,373.4,97.7,373.7,97.0,373.5,97.9,374.1,97.0,374.4,98.3,376.3,98.6,375.9,92.4,377.4,92.2,378.0,100.5,379.3,101.4,381.5,95.7,382.5,95.9,380.7,101.1,382.5,102.2,385.3,98.1,386.2,98.7,383.7,102.5,385.1,103.8,389.4,99.2,390.6,100.3,389.3,110.9,390.4,111.2,394.9,107.9,395.6,108.9,391.6,111.9,392.4,113.1,396.5,110.2,397.2,111.2,392.1,114.9,393.3,115.8,398.2,112.5,400.3,115.6,395.2,119.3,396.1,120.5,401.2,117.0,401.9,117.9,397.1,121.3,397.8,122.8,398.6,122.3,395.5,124.4,376.2,127.4,346.6,101.6,344.4,102.0,344.0,95.0,344.9,95.2,344.2,95.4,344.7,97.2,350.6,96.3,350.7,95.7,351.8,97.7,354.2,97.2,352.2,96.6,354.6,96.6,354.5,95.7,351.6,95.4,351.7,94.8,344.4,88.7,345.0,88.0,345.8,88.7,345.9,87.8,346.4,89.1,348.1,89.9,347.0,88.4,348.4,88.1,356.4,94.8,356.4,94.1,357.5,94.5,356.8,93.8,357.7,94.4,356.5,92.8,360.8,94.6,358.8,92.5,359.4,92.0,362.6,95.0,362.7,94.0,363.3,94.7,363.8,94.4,363.5,93.5,364.3,94.1,362.1,90.8,365.2,88.8,362.5,90.7,365.8,95.5,365.8,94.8,367.4,95.8],
    [348.1,94.1,350.6,95.2,348.3,95.9,345.9,95.5,345.9,94.9,349.5,95.0],
    [309.2,210.6,303.7,210.8,302.9,212.3,299.9,214.1,295.5,219.8,293.7,219.5,290.6,222.3,289.5,226.9,284.5,231.3,285.3,233.6,282.9,238.4,273.8,240.3,266.5,194.0,304.0,187.9,307.1,206.7,308.9,208.9],
    [267.3,386.1,256.2,386.1,267.0,373.5,271.3,370.3,278.2,360.2,279.6,359.2,284.9,349.9,271.3,343.0,272.1,332.6,271.6,323.6,269.4,323.4,269.2,313.5,271.3,312.2,281.2,312.0,280.8,310.8,284.2,311.0,287.0,312.2,287.9,310.0,295.3,309.9,296.5,306.3,299.3,309.1,301.7,309.3,303.6,310.7,317.2,314.0,310.1,318.1,314.1,318.3,317.7,316.7,322.9,316.6,327.1,317.8,312.7,336.8,312.0,339.1,303.9,351.6,297.0,364.3,288.4,373.9,288.2,375.1,281.1,380.2],
    [343.8,385.8,267.3,386.1,281.1,380.2,288.2,375.1,288.4,373.9,298.1,362.3,314.7,372.1,314.9,371.6,320.4,372.9,330.8,377.4,337.1,382.5],
    [271.3,343.0,250.8,337.6,241.4,333.5,236.9,329.0,234.7,324.6,227.5,320.2,229.0,306.3,233.6,300.3,231.3,297.1,230.2,274.0,232.7,273.7,232.5,268.5,239.8,268.1,239.1,257.4,246.6,257.1,251.0,261.0,252.7,265.5,257.1,270.9,256.4,273.3,257.3,275.0,258.9,274.5,266.2,276.6,268.4,278.0,272.9,278.2,277.6,285.0,284.7,287.1,285.8,288.5,286.0,290.7,288.3,292.1,289.5,291.9,291.2,293.9,293.9,295.1,294.6,301.1,294.2,302.5,291.2,305.0,291.1,306.2,292.2,307.2,296.0,306.2,295.3,309.9,287.9,310.0,287.0,312.2,284.2,311.0,280.8,310.8,281.2,312.0,271.3,312.2,269.2,313.5,269.4,323.4,271.6,323.6,272.1,332.6],
    [420.3,177.5,426.3,176.7,426.3,177.4,420.0,177.6,420.1,178.8,426.3,178.0,426.4,178.7,420.1,178.9,420.2,179.9,426.3,179.2,426.4,179.8,420.2,180.0,420.3,181.0,426.4,180.3,426.4,180.9,420.3,181.1,420.4,182.0,425.6,181.6,420.4,182.1,420.4,182.9,425.5,182.4,425.6,182.9,420.4,183.0,420.5,183.7,425.1,183.5,419.7,183.7,413.5,187.2,414.7,189.0,419.9,188.3,421.1,190.2,425.8,189.5,426.1,192.4,421.3,193.1,421.4,195.3,433.1,194.5,433.9,202.3,426.4,198.1,421.8,198.3,422.7,203.6,423.9,205.8,424.6,201.6,424.3,203.6,425.2,203.1,424.2,206.1,430.1,208.6,429.5,209.7,424.5,207.3,426.3,211.7,425.5,213.1,428.4,213.2,428.5,214.3,431.7,214.0,426.1,214.9,426.2,216.1,380.0,219.5,379.4,213.8,375.4,210.9,362.3,209.0,355.4,208.9,343.1,207.2,339.6,206.0,338.3,201.8,378.2,162.4,388.9,173.2,415.9,146.0,417.6,149.2,418.9,148.6,418.1,149.2,418.5,150.1,424.2,147.3,424.7,148.5,419.9,150.7,420.5,152.1,425.1,150.7,425.5,152.3,420.8,153.6,421.1,155.2,425.2,154.3,425.5,155.5,420.4,156.6,420.3,158.0,427.0,157.7,427.3,162.5,419.9,163.2,419.8,164.9,424.8,164.5,424.9,165.6,419.7,166.2,419.6,167.7,422.9,167.5,423.0,169.1,419.7,169.5,419.5,170.7,426.4,170.5,426.5,171.6,419.5,172.4,419.5,173.7,426.2,173.7,419.8,174.7,419.9,176.1,426.2,175.3,426.3,176.1,419.9,176.2],
    [437.4,259.6,430.9,260.4,431.4,263.8,383.3,267.3,384.6,262.3,384.9,252.4,384.0,246.0,382.5,243.1,377.2,238.0,377.1,234.1,379.0,229.4,380.0,219.5,430.7,216.0,430.9,217.1,423.9,217.6,422.4,221.0,422.2,225.4,420.6,226.2,422.8,227.7,423.1,227.1,425.4,226.9,425.6,230.0,427.5,230.5,427.1,225.0,427.8,230.1,429.4,230.0,428.7,229.3,428.3,224.7,429.1,224.4,429.7,224.7,430.2,230.0,432.0,229.8,431.9,223.3,432.4,229.8,433.3,229.7,433.4,223.0,434.6,222.4,434.9,230.2,429.7,230.6,432.7,234.8,433.4,234.8,433.1,230.5,434.2,230.5,434.6,236.2,435.9,236.1,435.2,227.0,436.4,236.1,438.4,235.9,437.7,226.7,438.3,226.6,439.1,236.8,433.9,237.9,434.5,241.7,434.1,247.0,435.6,249.9,434.3,250.9,428.0,251.2,427.9,252.1,430.4,252.2,431.2,255.8,434.3,257.1,437.5,257.2],
    [285.2,191.0,242.6,197.9,213.5,199.5,211.4,159.0,241.0,158.4,240.6,154.8,248.3,152.8,248.4,159.5,256.0,159.2,256.8,175.4,264.0,175.1,283.1,172.1,282.5,175.0],
    [418.7,271.9,413.5,272.1,409.4,269.9,407.6,269.7,407.7,272.9,410.8,274.2,410.7,273.5,411.5,273.8,411.0,274.2,413.3,275.1,421.0,273.9,421.2,274.4,438.1,273.6,438.2,274.2,447.7,274.2,449.2,275.7,448.8,277.7,450.6,279.9,453.8,278.5,465.6,294.0,464.1,294.9,451.0,295.7,452.2,298.2,453.9,299.3,466.1,299.3,457.2,302.8,452.6,302.8,447.6,299.2,445.6,299.1,446.4,300.2,448.3,300.6,449.0,302.1,448.2,305.3,446.5,306.4,446.7,308.7,448.0,307.7,449.0,308.9,448.4,310.1,449.0,311.2,447.4,315.4,448.3,314.7,449.6,314.9,449.1,315.9,450.6,315.8,455.8,311.1,462.0,317.5,463.1,317.6,463.8,316.6,466.0,317.6,467.8,316.8,471.0,312.3,468.1,316.9,470.8,314.6,468.9,317.7,471.6,315.1,470.1,318.5,472.0,315.9,471.3,317.3,474.6,319.5,476.5,317.0,477.0,317.4,475.2,320.0,476.5,320.9,478.3,318.4,479.0,318.8,477.2,321.4,478.7,323.0,481.0,323.5,481.3,322.6,483.2,322.3,485.8,323.9,485.4,324.6,478.6,326.6,477.8,327.5,488.2,324.8,488.8,325.4,487.9,326.3,482.1,328.5,490.0,327.0,487.6,334.7,479.3,337.0,480.2,340.1,487.7,337.8,488.0,338.7,479.5,341.2,471.8,335.6,470.9,336.1,477.6,341.5,476.7,342.7,483.1,347.4,482.5,348.2,476.2,343.5,474.3,346.0,485.0,354.0,483.1,356.5,476.8,351.9,474.7,354.8,486.3,364.0,486.0,364.4,477.0,357.8,474.2,361.5,482.9,368.5,473.9,362.0,471.0,365.7,480.4,373.0,470.7,365.8,472.9,362.7,472.4,362.3,470.3,363.6,465.3,358.9,461.3,358.3,459.0,355.8,455.1,354.9,451.0,355.3,449.9,352.7,447.4,350.8,445.8,343.0,443.9,339.9,440.4,340.7,437.2,345.7,435.3,347.0,431.4,345.2,425.7,340.2,422.8,339.2,421.4,340.0,430.7,346.6,430.9,348.2,429.5,350.6,429.9,351.8,433.3,354.0,434.2,355.5,436.4,355.8,446.1,363.2,443.4,368.4,439.8,372.0,437.2,376.6,437.0,378.7,439.6,381.0,442.0,385.0,444.5,384.1,445.5,382.0,446.4,381.8,449.8,383.8,449.7,385.2,438.6,385.5,436.1,384.4,426.9,383.0,423.5,381.0,421.7,381.6,418.8,384.8,415.1,382.1,413.2,383.3,411.0,381.8,407.1,385.6,403.0,385.5,401.5,376.7,398.6,369.9,394.8,364.5,391.5,348.8,383.6,321.8,377.2,309.3,374.4,306.4,373.0,299.3,374.8,288.2,380.3,279.2,383.3,267.3,431.4,263.8,430.9,260.4,446.2,259.0,446.9,269.2,426.4,270.4,420.6,272.5],
    [333.0,246.4,336.2,287.8,319.9,289.2,316.3,288.8,310.2,290.2,309.3,287.7,299.5,278.9,299.6,275.1,298.6,273.5,292.3,275.4,289.1,274.4,290.6,273.4,290.3,270.1,291.7,267.8,293.7,257.2,297.6,247.5,302.3,246.8,302.5,249.8,305.1,249.7,305.0,248.5],
    [273.8,240.3,273.9,240.9,270.9,241.9,267.7,244.5,267.8,246.5,265.9,249.6,262.9,260.6,261.5,261.4,256.8,259.9,251.0,261.0,246.6,257.1,239.1,257.4,239.8,268.1,217.6,269.3,214.9,221.0,255.3,218.7,261.4,219.9,270.2,218.3],
    [310.2,290.2,309.1,295.0,307.0,299.1,300.9,298.0,299.6,299.6,300.6,302.2,300.3,309.2,296.5,306.3,294.9,306.0,292.2,307.2,291.1,306.2,291.2,305.0,294.2,302.5,294.6,301.1,293.9,295.1,291.2,293.9,289.5,291.9,288.3,292.1,286.0,290.7,285.8,288.5,284.7,287.1,277.6,285.0,273.2,278.6,275.5,277.7,289.0,274.2,289.3,275.0,292.3,275.4,298.6,273.5,299.6,275.1,299.5,278.9,309.3,287.7],
    [229.0,386.2,156.4,386.5,154.5,375.7,153.6,374.8,148.9,354.7,144.3,323.9,144.4,319.0,143.2,307.8,158.1,307.5,161.7,308.6,164.8,311.1,168.9,312.3,182.8,311.7,182.4,302.4,184.9,300.4,185.8,300.4,189.2,303.2,194.2,303.7,202.6,301.6,205.3,302.7,229.0,301.1,232.2,298.6,233.6,300.3,230.3,303.7,228.3,309.8,225.4,359.2,228.7,373.4],
    [343.6,95.3,344.4,102.0,346.6,101.6,376.2,127.4,337.9,133.6,332.9,102.5,330.2,97.8,330.3,94.2,331.5,91.7,334.0,90.1,335.9,90.7,335.5,91.2,334.0,90.6,332.2,91.5,330.8,94.2,330.8,97.7,331.3,99.3,332.0,99.5,331.9,99.0,332.5,99.8,331.8,100.1,334.6,101.9,338.1,101.5,342.2,97.9,341.7,97.0,342.3,97.8,342.7,97.3,342.1,96.6,342.8,97.3,343.3,96.5,339.3,91.6],
    [453.0,28.1,463.3,31.3,476.5,56.0,474.8,61.0,482.0,63.1,481.7,64.1,474.7,61.9,473.3,66.8,472.2,68.1,471.5,67.8,457.7,75.2,460.6,82.5,463.0,84.6,465.7,85.6,467.7,85.4,473.8,80.7,478.3,80.4,479.1,79.5,484.2,77.9,485.5,78.6,484.7,82.4,480.6,85.2,480.3,91.7,481.4,91.5,482.5,89.8,481.8,91.8,480.4,92.0,480.8,97.9,479.2,99.0,478.2,101.0,475.7,99.6,473.1,99.4,466.4,99.9,465.2,98.5,459.5,96.3,456.3,93.8,453.7,90.1,453.7,88.8,455.2,88.4,456.6,83.6,456.1,82.1,456.9,82.1,457.3,79.5,456.8,77.2,449.2,62.8,447.8,64.6,449.1,62.6,439.3,43.9,442.6,33.4,452.3,28.0,454.2,25.1],
    [251.0,261.0,256.8,259.9,261.5,261.4,262.9,260.6,265.9,249.6,267.8,246.5,267.7,244.5,270.9,241.9,273.9,240.9,273.8,240.3,282.9,238.4,285.3,233.7,285.1,239.9,288.8,241.5,290.4,241.3,294.1,245.2,297.8,247.7,294.6,254.0,291.7,267.8,290.3,270.1,290.6,273.4,289.1,274.4,282.3,275.6,273.2,278.6,268.4,278.0,266.2,276.6,258.9,274.5,257.3,275.0,256.4,273.3,257.1,270.9,252.7,265.5],
    [211.4,159.0,213.5,199.5,132.7,204.3,132.7,198.0,132.6,193.2,141.9,192.8,141.0,179.2,151.0,179.6,150.6,176.1,180.1,174.1,179.8,168.8,192.2,168.1,191.5,157.3,198.5,156.8,199.1,156.1,199.7,157.0,205.5,158.5],
    [403.0,385.5,343.8,385.8,337.1,382.5,330.8,377.4,320.4,372.9,318.9,373.0,314.9,371.6,316.8,366.8,320.4,361.8,331.8,364.6,331.2,361.6,331.9,356.7,330.9,356.2,332.5,353.9,332.7,351.5,337.9,352.6,337.7,355.1,366.4,347.3,389.0,339.7,394.8,364.5,398.6,369.9,401.5,376.7],
    [266.4,194.2,270.2,218.3,261.4,219.9,255.3,218.7,134.1,225.5,133.4,218.1,132.7,215.8,132.7,204.3,242.6,197.9],
    [232.2,298.6,229.0,301.1,205.3,302.7,202.6,301.6,194.2,303.7,189.2,303.2,185.8,300.4,184.9,300.4,182.4,302.4,182.8,311.7,168.9,312.3,164.8,311.1,161.7,308.6,158.1,307.5,143.2,307.8,142.4,297.2,142.8,293.6,142.0,290.9,142.0,287.3,140.6,281.6,141.2,279.2,217.9,274.7,217.6,269.3,232.5,268.5,232.7,273.7,230.2,274.0,231.3,297.1],
    [404.7,121.0,399.4,125.1,401.0,127.4,405.7,124.3,406.3,125.1,401.8,128.5,402.7,128.4,402.9,129.5,407.1,126.3,407.7,127.2,403.4,130.7,406.5,129.3,405.0,130.3,407.5,134.0,410.8,132.2,411.7,133.4,408.9,136.2,410.0,136.1,410.6,136.9,409.9,138.9,410.5,140.2,415.9,146.0,388.9,173.2,378.2,162.4,377.3,162.4,375.1,149.0,382.3,147.9,379.1,126.9,395.5,124.4,397.9,123.0,399.3,124.6],
    [256.2,386.1,229.0,386.2,228.7,373.4,225.4,359.2,227.3,322.1,227.5,320.2,234.7,324.6,236.9,329.0,241.4,333.5,250.8,337.6,272.0,343.1,284.9,349.9,279.6,359.2,278.2,360.2,271.3,370.3,267.0,373.5],
    [334.9,271.7,330.3,209.0,331.3,208.9,338.3,201.8,339.6,206.0,343.1,207.2,375.4,210.9,379.4,213.8,380.1,223.2,379.0,229.4,377.1,234.1,377.2,238.0,382.5,243.1,384.0,246.0,384.9,252.4,384.6,262.3,383.3,267.3,378.3,268.1,374.2,270.2,345.4,270.8],
    [281.7,101.1,282.0,102.9,280.4,103.1,280.6,108.4,278.8,110.1,278.2,113.5,279.2,115.6,282.1,116.6,285.7,144.7,267.2,148.2,240.6,154.8,241.0,158.4,212.4,159.1,205.5,158.5,199.7,157.0,199.1,156.1,200.1,154.9,200.0,152.1,194.2,148.6,200.3,138.4,203.7,125.6,204.1,124.7,204.9,124.8,208.0,117.1,208.7,112.8,211.4,105.4,212.1,97.9,213.3,96.8,213.1,90.8,213.7,89.6,216.4,89.8,217.3,92.8,220.4,94.7,230.0,96.4,231.5,94.0,232.6,95.0,231.3,94.4,230.1,96.4,234.1,101.0,235.6,101.1,235.6,101.9,239.0,104.5,240.4,102.7,239.0,104.5,246.1,107.1,258.0,105.4,266.9,102.5,271.5,103.1],
    [285.3,233.7,284.5,231.3,289.5,226.9,290.6,222.3,293.7,219.5,295.5,219.8,299.9,214.1,302.9,212.3,303.7,210.8,318.1,209.9,330.3,209.0,333.0,246.4,305.0,248.5,305.1,249.7,302.5,249.8,302.3,246.8,297.6,247.5,295.1,246.3,290.4,241.3,288.8,241.5,285.1,239.9],
    [217.6,269.3,217.9,274.7,141.2,279.2,140.2,272.0,140.5,267.9,138.8,264.2,137.3,254.8,135.6,234.0,134.2,229.4,134.1,225.5,214.9,221.0],
    [336.2,287.8,336.7,294.6,334.9,299.9,330.8,304.9,324.0,310.2,317.2,314.0,303.6,310.7,300.3,309.2,300.6,302.2,299.6,299.6,300.9,298.0,307.0,299.1,310.2,291.9,310.0,290.2,316.3,288.8,319.9,289.2],
    [157.7,387.9,406.4,387.9,425.8,400.0,151.3,400.0],
    [-66.1,-51.9,-66.1,57.7,97.5,76.5,119.3,62.0,151.3,54.3,183.3,45.6,207.3,45.6,211.9,47.6,221.1,36.1,218.8,24.5,230.2,12.1,214.2,-8.7,208.5,-51.9],
    [345.0,47.5,344.1,48.1,342.4,48.1,340.1,47.5,337.6,46.4,335.4,45.0,333.7,43.4,332.7,41.9,332.8,40.8,333.7,40.2,335.4,40.2,337.7,40.8,340.1,41.9,342.4,43.3,344.1,44.9,345.0,46.4]
  ];
  // the hills, as soft bumps: [x, y, radius, height]
  static HILLS = [
    [282, 253, 22, 0.34], [269, 299, 20, 0.32], [258, 243, 18, 0.22], [359, 285, 16, 0.15], [390, 235, 18, 0.12],
    [355, 141, 14, 0.14], [347, 118, 12, 0.14], [378, 114, 10, 0.12], [304, 143, 26, 0.1], [273, 180, 14, 0.08],
    [250, 139, 26, 0.09], [350, 358, 22, 0.12], [323, 418, 40, 0.34], [151, 6, 70, 0.5], [470, 91, 10, 0.1],
  ];
  // parks, stippled as woods: Golden Gate Park, and the Presidio
  static PARKS = [[137, 198, 269, 224], [200, 95, 282, 156]];
  static LAKES = [[179, 332, 9, 14]];      // Lake Merced: [x, y, rx, ry]
  static PLACES = [
    { id: "ferry", name: "Ferry Building", kind: "Market hall", x: 406, y: 134,
      note: "Coffee, oysters and the Saturday farmers market. The walk starts here." },
    { id: "dolores", name: "Dolores Park", kind: "Park", x: 330, y: 238,
      note: "Sunny when the rest of the city is in fog. Best view from the top corner." },
    { id: "twin", name: "Twin Peaks", kind: "Summit, 282 m", x: 282, y: 253, side: "left",
      note: "The whole city at your feet. Windy at the top, so bring a layer." },
    { id: "park", name: "Golden Gate Park", kind: "Park", x: 194, y: 210,
      note: "Longer than Central Park. There are bison at the west end." },
    { id: "beach", name: "Ocean Beach", kind: "Beach", x: 140, y: 237, side: "left",
      note: "Cold water and big waves. Stay for the sunset, skip the swim." },
    { id: "bridge", name: "Golden Gate Bridge", kind: "Bridge", x: 214, y: 70,
      note: "2.7 km across. Walk the east side, and go early: the fog comes in by four." },
    { id: "alcatraz", name: "Alcatraz", kind: "Island", x: 339, y: 44,
      note: "Ferries from Pier 33. Book a few days ahead." },
    { id: "merced", name: "Lake Merced", kind: "Lake", x: 179, y: 332, water: true,
      note: "A quiet 7 km loop round the water." },
  ];
  static TRAIL = ["ferry", "dolores", "twin", "park", "beach", "bridge"];
  // the bridges: the Golden Gate (Fort Point to Lime Point), the Bay Bridge (Rincon Point, Yerba Buena, on to Oakland)
  static BRIDGES = ["M215.3 90.9 L211.9 47.6", "M419 150 L470.5 96.7", "M474 94 L620 60"];
  static PIN = { drag: { w: 34, z: 0.78 }, glide: { w: 17, z: 0.85 }, lift: 12, g: 1900,
                 squash: { w: 23, z: 0.28 }, lean: { w: 17, z: 0.42 } };

  /**
   * @param {HTMLElement} root
   * @param {{ places?: { id: string, name: string, kind: string, x: number, y: number, note: string, side?: string, water?: boolean }[],
   *   trail?: string[], title?: string, onChange?: (open: boolean) => void }} [options]
   */
  constructor(root, { places = FoldMap.PLACES, trail, title = "San Francisco", onChange } = {}) {
    this.root = root;
    this.places = places;
    // San Francisco's walk goes with San Francisco's places; other places have none unless given
    trail ??= places === FoldMap.PLACES ? FoldMap.TRAIL : [];
    this.trail = trail.map(id => places.find(p => p.id === id)).filter(Boolean);
    this.title = title;
    this.onChange = onChange;
    this.reduce = matchMedia("(prefers-reduced-motion: reduce)");
    this.#build();
    this.#pinInit();
    this.#cardInit();

    const { W, H } = FoldMap;
    this.veil = new ClothDrop({ root, body: this.body, inner: this.inner, stage: this.stage, canvas: this.stage.firstChild,
                                tuck: 0, mesh: ClothDrop.foldMesh(W, H), shade: "smooth", pad: 260 });
    this.veil.onFoldShape = b => this.#shape(b);
    this.veil.onUnfolded = () => { this.root.setAttribute("data-open", ""); };
    this.veil.onFolded = () => { this.root.setAttribute("data-folded", ""); this.#packetAt(this.box); };

    this.packet.addEventListener("click", () => this.open());
    this.#grabbing();
    this.packet.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") this.veil.peek(true); });
    this.packet.addEventListener("pointerleave", () => this.veil.peek(false));
    this.ready = this.#start();
  }

  get isOpen() { return this.wantOpen === true; }

  /** The map's inks, from its CSS (--map-* and the theme's text): dark paper by default, light paper in light mode. */
  #pal() {
    const cs = getComputedStyle(this.root), v = n => cs.getPropertyValue(n).trim();
    const rgb = (v("--map-ink-rgb") || "232 232 232").split(/\s+/).join(",");
    return {
      ink: v("--map-ink") || "#e8e8e8", inkRgb: rgb, relief: v("--map-relief") || v("--map-ink") || "#e6e6e6",
      back: v("--map-back") || "#272727", cover: v("--map-cover") || "#2e2e2e", coverInk: v("--map-cover-ink") || "#d8d8d8",
      threadA: v("--map-thread-a") || "rgba(255,255,255,0.022)", threadB: v("--map-thread-b") || "rgba(0,0,0,0.05)",
      text: v("--fabric-text") || "#e0e0e0", mid: v("--fabric-text-mid") || "rgba(224,224,224,0.6)", dim: v("--fabric-text-dim") || "rgba(224,224,224,0.38)",
    };
  }

  async #start() {
    await document.fonts.load("500 16px Geist").catch(() => {});
    await this.terrain.decode?.().catch(() => {});
    if (this.destroyed) return;                              // (taken down while it was getting ready)
    this.veil.setBack(this.#back());
    if (!this.veil.gl) {                                     // no WebGL: just the map
      this.root.setAttribute("data-ready", "");
      this.#shape([0, 0, FoldMap.W, FoldMap.H]);
      this.wantOpen = true;
      return;
    }
    await this.veil.folded();
    if (this.destroyed) return;
    this.root.setAttribute("data-folded", "");
    this.root.setAttribute("data-ready", "");
    this.#packetAt(this.box);
  }

  /**
   * Stop everything it has running (the pin, the cloth's frames and timers)
   * and let its two WebGL contexts go. The component calls it on unmount.
   */
  destroy() {
    this.destroyed = true;
    this.#pinStop();
    for (const c of [this.veil, this.card]) {
      c.token++;                                             // anything it was getting ready for: dropped
      cancelAnimationFrame(c.raf); cancelAnimationFrame(c.craf); cancelAnimationFrame(c.uraf);
      clearTimeout(c.fadeT); clearTimeout(c.preT);
      c.gl?.getExtension("WEBGL_lose_context")?.loseContext();
    }
  }

  /** Unfold it. */
  async open() {
    await this.ready;
    if (this.destroyed || this.wantOpen) return;   // (taken down while it was getting ready)
    this.wantOpen = true;
    this.root.removeAttribute("data-folded");
    this.onChange?.(true);
    if (this.reduce.matches) { this.veil.cut(); this.#shape([0, 0, FoldMap.W, FoldMap.H]); this.root.setAttribute("data-open", ""); return; }
    this.veil.unfold();
    // focus goes onto the map: the pin is the thing to use
    setTimeout(() => this.drop.focus({ preventScroll: true, focusVisible: false }), 30);
  }

  /** Fold it back up. */
  async close() {
    await this.ready;
    if (this.destroyed || !this.wantOpen) return;
    this.wantOpen = false;
    this.root.removeAttribute("data-open");
    this.onChange?.(false);
    this.card.unpop();
    this.#pinStop();
    if (this.reduce.matches) { await this.veil.folded(); this.root.setAttribute("data-folded", ""); this.#packetAt(this.box); return; }
    this.veil.fold();
  }

  /**
   * Once open, the map is cloth to grab and pull: press anywhere on it (not
   * the pin) and that point of the sheet follows your hand, lifting as you
   * pull; fold a corner over, bunch it up; on release it relaxes and lies flat.
   */
  #grabbing() {
    this.root.addEventListener("pointerdown", async e => {
      if (e.button !== 0 || !this.root.hasAttribute("data-open")) return;
      if (e.target.closest(".fmap__drop, .fmap-card, .fmap__packet")) return;
      e.preventDefault();
      const id = e.pointerId, at = ev => { const r = this.root.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
      let last = at(e), up = false;
      const move = ev => { if (ev.pointerId === id) { last = at(ev); this.veil.drag(...last); } };
      const end = ev => {
        if (ev.pointerId !== id) return;
        up = true;
        removeEventListener("pointermove", move, true);
        removeEventListener("pointerup", end, true);
        removeEventListener("pointercancel", end, true);
        this.root.removeAttribute("data-held");
        this.veil.release();
      };
      addEventListener("pointermove", move, true);
      addEventListener("pointerup", end, true);
      addEventListener("pointercancel", end, true);
      this.root.setAttribute("data-held", "");
      this.card.unpop();
      const ok = await this.veil.grab(...last);
      if (!ok) { this.root.removeAttribute("data-held"); return; }
      this.veil.drag(...last);
      if (up) this.veil.release();                   // let go while it was getting ready
    });
  }

  // ---------------------------------------------------------------- the sheet's footprint

  /** Where the sheet lies on the table right now (the folded packet is what you click). */
  #shape(b) { this.box = b; }

  #packetAt(b) {
    if (!b) return;
    Object.assign(this.packet.style, {
      left: b[0] + "px", top: b[1] + "px", width: b[2] - b[0] + "px", height: b[3] - b[1] + "px",
    });
  }

  // ---------------------------------------------------------------- markup

  #build() {
    const { W, H } = FoldMap, r = this.root, el = (tag, cls, html = "") => {
      const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e;
    };
    r.setAttribute("role", "region");
    r.setAttribute("aria-label", `${this.title}, a folded map`);
    this.body = el("div", "fmap__body");
    this.inner = el("div", "fmap__inner");
    this.terrain = el("img", "fmap__terrain"); this.terrain.alt = "";
    this.terrain.src = FoldMap.relief(W, H, this.#pal().relief);
    const trail = `<svg class="fmap__trail" viewBox="0 0 ${W} ${H}" aria-hidden="true">${FoldMap.BRIDGES.map(d => `<path class="bridge-halo" d="${d}"/><path class="bridge" d="${d}"/>`).join("")}<path class="halo" d="${FoldMap.#trail(this.trail)}"/><path class="line" d="${FoldMap.#trail(this.trail)}"/></svg>`;
    this.inner.append(this.terrain);
    this.inner.insertAdjacentHTML("beforeend", trail +
      `<div class="fmap__title"><span class="fmap__name">${esc(this.title)}</span><span class="fmap__kind">Walking map · 1 : 150 000</span></div>` +
      `<div class="fmap__north" aria-hidden="true"><svg viewBox="0 0 12 18"><path d="M6 1 L10.5 16 L6 12.5 L1.5 16 Z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="M6 1 L6 12.5 L1.5 16 Z" fill="currentColor"/></svg>N</div>` +
      `<div class="fmap__scale" aria-hidden="true"><i></i><span><b>0</b><b>2 km</b></span></div>`);
    for (const p of this.places) {
      const s = el("span", "fmap__place", p.name);
      s.style.left = p.x + "px"; s.style.top = p.y + "px";
      if (p.side) s.dataset.side = p.side;
      if (p.water) s.dataset.kind = "water";
      this.inner.append(s);
    }
    this.body.append(this.inner);
    this.stage = el("div", "cloth fmap__cloth", "<canvas></canvas>"); this.stage.setAttribute("aria-hidden", "true");
    this.packet = el("button", "fmap__packet"); this.packet.type = "button";
    this.packet.setAttribute("aria-label", `Open the map of ${this.title}`);
    r.append(this.body, this.stage, this.packet);
  }

  /** A smooth path through the places, in order (Catmull-Rom as cubic Béziers). */
  static #trail(ps) {
    const P = ps.map(p => [p.x, p.y]);
    if (P.length < 1) return "";
    let d = `M${P[0][0]} ${P[0][1]}`;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], e = P[i + 2] || c;
      d += ` C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ` +
           `${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0]} ${c[1]}`;
    }
    return d;
  }

  // ---------------------------------------------------------------- the city (dither)

  /**
   * The cloth's weave: very faint threads both ways, so it reads as fabric
   * up close and as a plain surface from a step back. (The live map has the
   * same weave in CSS, so the cloth and the live map match at the hand-off.)
   */
  /** The weave's two thread colours (the theme's: set from the map's CSS before it's drawn). */
  static threads = ["rgba(255,255,255,0.022)", "rgba(0,0,0,0.05)"];

  static weave(g, W, H, x = 0, y = 0, w = W, h = H) {
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = FoldMap.threads[0];
    for (let k = Math.ceil(y / 3) * 3; k < y + h; k += 3) g.fillRect(x, k, w, 1);
    g.fillStyle = FoldMap.threads[1];
    for (let k = Math.ceil(x / 3) * 3 + 1; k < x + w; k += 3) g.fillRect(k, y, 1, h);
    g.restore();
  }

  /** The land as a mask: the outline filled (and stroked, closing hairline gaps between neighbourhoods), at 2× and softened. */
  static #mask() {
    if (FoldMap.maskData) return FoldMap.maskData;
    const { W, H } = FoldMap, cv = document.createElement("canvas");
    cv.width = W * 2; cv.height = H * 2;
    const g = cv.getContext("2d", { willReadFrequently: true });
    g.scale(2, 2);
    g.filter = "blur(0.6px)";
    g.fillStyle = g.strokeStyle = "#fff"; g.lineWidth = 3; g.lineJoin = "round";   // wide enough to close the seams between neighbourhoods
    for (const r of FoldMap.LAND) {
      g.beginPath();
      for (let k = 0; k < r.length; k += 2) { if (k) g.lineTo(r[k], r[k + 1]); else g.moveTo(r[k], r[k + 1]); }
      g.closePath(); g.fill(); g.stroke();
    }
    g.globalCompositeOperation = "destination-out";            // the lakes
    for (const [x, y, rx, ry] of FoldMap.LAKES) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }
    const d = g.getImageData(0, 0, W * 2, H * 2).data, m = new Float32Array(W * 2 * H * 2);
    for (let k = 0; k < m.length; k++) m[k] = d[k * 4 + 3] / 255;
    return (FoldMap.maskData = m);
  }

  /** Height at (x, y): sea below 0.3, land above it, with the city's hills. Deterministic. */
  static elevation(x, y) {
    const { W, H } = FoldMap, m = FoldMap.#mask(), MW = W * 2, MH = H * 2;
    const fx = Math.max(0, Math.min(MW - 1.001, x * 2 - 0.5)), fy = Math.max(0, Math.min(MH - 1.001, y * 2 - 0.5));
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * MW + i;
    const land = m[k] * (1 - u) * (1 - v) + m[k + 1] * u * (1 - v) + m[k + MW] * (1 - u) * v + m[k + MW + 1] * u * v;
    if (land < 0.5) return 0.2 + land * 0.18;                     // sea (and the shallow edge)
    let e = 0.302 + (land - 0.5) * 0.02;
    for (const [cx, cy, r, h] of FoldMap.HILLS) { const dx = (x - cx) / r, dy = (y - cy) / r; e += h * Math.exp(-(dx * dx + dy * dy)); }
    return e;
  }

  /** Inside a park (stippled as woods)? */
  static park(x, y) { return FoldMap.PARKS.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d); }

  /** The city as a light 1-bit dither: a plain sea, a coastline, land stippled by height and light, contours, parks as woods. */
  static relief(W, H, ink = "#e6e6e6") {
    const dpr = Math.max(1, Math.min(2, devicePixelRatio || 1)), cell = 2, T = 0.3;
    const cv = document.createElement("canvas");
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const g = cv.getContext("2d");
    g.scale(dpr, dpr);
    g.fillStyle = ink;
    const BAYER = Dither.T4;
    const E = FoldMap.elevation, nx = Math.ceil(W / cell), ny = Math.ceil(H / cell);
    const grid = new Float32Array((nx + 1) * (ny + 1));
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) grid[j * (nx + 1) + i] = E((i + 0.5) * cell, (j + 0.5) * cell);
    const at = (i, j) => grid[Math.min(ny, Math.max(0, j)) * (nx + 1) + Math.min(nx, Math.max(0, i))];
    // bands: below the sea line, the sea; above it, 20 m contours.
    // A line is drawn where a cell's band differs from a neighbour's: one cell wide, everywhere.
    const band = e => e < T ? -1 - Math.floor((T - e) / 0.045) : Math.floor((e - T) / 0.06);
    const edge = (i, j) => { const b = band(at(i, j)); return b !== band(at(i + 1, j)) || b !== band(at(i, j + 1)); };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const e = at(i, j), x = i * cell, y = j * cell, b = band(e);
      let f;
      if (e < T) {
        // sea: plain, but for the coastline
        const coast = band(at(i + 1, j)) >= 0 || band(at(i, j + 1)) >= 0 || band(at(i - 1, j)) >= 0 || band(at(i, j - 1)) >= 0;
        f = coast ? 1 : 0;
      } else {
        // land: a light stipple, a little denser up high and on the shaded side
        const gx = at(i + 1, j) - at(i - 1, j), gy = at(i, j + 1) - at(i, j - 1);
        const shade = Math.max(-0.06, Math.min(0.08, (-gx * 0.75 - gy) * 3)); // light from the north-west
        f = 0.02 + 0.2 * ((e - T) / 0.4) + shade;             // flat ground stays plain; the hills stipple
        if (FoldMap.park(x, y) && i % 3 === 0 && j % 3 === (i % 6 ? 1 : 0)) f = 0.9;   // woods: a loose stipple of trees
        if (b > 0 && edge(i, j)) f = Math.max(f, 0.5);         // contours
      }
      if (f > BAYER[(j % 4) * 4 + (i % 4)]) g.fillRect(x + 0.3, y + 0.3, cell - 0.6, cell - 0.6);
    }
    return cv.toDataURL();
  }

  /**
   * The sheet's back, printed like a real walking map's: the cover, a key and
   * some notes, each on the panel that shows while it unfolds. A panel's back
   * is seen after it has turned over, so each one is drawn the way it will be
   * seen: the thirds turn side to side (mirrored), the cover end over end
   * (upside down).
   */
  #back() {
    const { W, H } = FoldMap, F = ClothDrop.FOLD, dpr = Math.max(1, devicePixelRatio || 1);
    const cv = document.createElement("canvas");
    cv.width = Math.ceil(W * dpr); cv.height = Math.ceil(H * dpr);
    const g = cv.getContext("2d");
    g.scale(dpr, dpr);
    const P = this.#pal();
    FoldMap.threads = [P.threadA, P.threadB];
    g.beginPath(); g.roundRect(0, 0, W, H, 14); g.clip();
    g.fillStyle = P.back; g.fillRect(0, 0, W, H);
    FoldMap.weave(g, W, H);
    const BAYER = Dither.T4;
    const font = (w, px) => `${w} ${px}px Geist, system-ui, sans-serif`;
    const TEXT = P.text, MID = P.mid, DIM = P.dim;
    const dither = (x, y, w, h, f, cell = 1.5) => {
      for (let j = 0; j * cell < h; j++) for (let i = 0; i * cell < w; i++)
        if (f(i * cell, j * cell) > BAYER[(j % 4) * 4 + (i % 4)]) g.fillRect(x + i * cell + 0.2, y + j * cell + 0.2, cell - 0.4, cell - 0.4);
    };
    // a third, seen after turning side to side: drawn mirrored about its middle
    const mirrored = (x0, x1, draw) => { g.save(); g.translate(x0 + x1, 0); g.scale(-1, 1); draw(x0, x1 - x0); g.restore(); };

    // ---- the right third's back (shows first, once the half is open): the key
    mirrored((2 * W) / 3 + F.wr, W, (x) => {
      const L = x + 22;
      g.textBaseline = "alphabetic";
      // (the half fold runs across y 200–258, and the top 58 shows on the folded packet: nothing printed there)
      g.fillStyle = TEXT; g.font = font(500, 13); g.fillText("Key", L, 80);
      const row = (y, label, mark) => { mark(L, y - 4); g.fillStyle = MID; g.font = font(400, 11.5); g.fillText(label, L + 34, y); };
      row(100, "The walk", (x, y) => { g.fillStyle = `rgba(${P.inkRgb},0.9)`; for (let k = 0; k < 3; k++) g.fillRect(x + k * 8, y, 4, 1.6); });
      row(117, "Place", (x, y) => { g.fillStyle = P.ink; g.beginPath(); g.arc(x + 11, y + 0.8, 3.5, 0, 7); g.fill(); });
      row(134, "Lake", (x, y) => { g.strokeStyle = P.ink; g.lineWidth = 1.5; g.beginPath(); g.arc(x + 11, y + 0.8, 3, 0, 7); g.stroke(); });
      row(151, "Contours, 50 m", (x, y) => { g.strokeStyle = `rgba(${P.inkRgb},0.45)`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + 3); g.bezierCurveTo(x + 8, y - 4, x + 16, y + 6, x + 24, y - 1); g.stroke(); });
      g.fillStyle = P.ink;
      const sw = (y, label, f) => { dither(L, y - 9, 24, 12, f); g.fillStyle = MID; g.font = font(400, 11.5); g.fillText(label, L + 34, y); g.fillStyle = P.ink; };
      sw(169, "Parks", (u, v) => ((u / 1.5) % 3 < 1 && (v / 1.5) % 3 < 1 ? 0.9 : 0));
      sw(187, "Low to high", (u) => 0.12 + (u / 24) * 0.6);
      g.fillStyle = TEXT; g.font = font(500, 13); g.fillText("The walk", L, 284);
      g.fillStyle = MID; g.font = font(400, 11.5);
      ["Ferry Building to the bridge,", "about 19 km: a long day.", "Twin Peaks is the steep part.", "Then it's downhill to the sea."]
        .forEach((t, i) => g.fillText(t, L, 305 + i * 17));
    });

    // ---- the left third's back (shows next): notes
    mirrored(0, W / 3 - F.wl, (x) => {
      const L = x + 22;
      g.textBaseline = "alphabetic";
      g.fillStyle = TEXT; g.font = font(500, 13); g.fillText("Good to know", L, 80);
      g.font = font(400, 11.5); g.fillStyle = MID;
      ["Fog most afternoons.", "Bring layers, even in July.", "Muni runs to every stop", "on the walk.", "Cable cars: cash or app."]
        .forEach((t, i) => g.fillText(t, L, 101 + i * 17));
      g.fillStyle = TEXT; g.font = font(500, 13); g.fillText("Sun", L, 284);
      const tides = [["Mon", "7:01", "16:52"], ["Tue", "7:02", "16:52"], ["Wed", "7:03", "16:51"], ["Thu", "7:04", "16:51"]];
      g.font = font(400, 11.5);
      tides.forEach(([d, a, b], i) => {
        const y = 305 + i * 16;
        g.fillStyle = DIM; g.fillText(d, L, y);
        g.fillStyle = MID; g.fillText(a, L + 44, y); g.fillText(b, L + 96, y);
      });
      g.fillStyle = DIM; g.font = font(400, 11); g.fillText("Rise and set, fog permitting", L, 380);
    });

    // ---- the cover: the bottom-middle panel's back, seen end over end (upside down)
    const x0 = W / 3, y0 = H / 2 + F.wy, cw = W / 3, ch = H - y0;
    g.save();
    g.translate(0, y0 + H); g.scale(1, -1);
    g.fillStyle = P.cover; g.fillRect(x0, y0, cw, ch);
    FoldMap.weave(g, W, H, x0, y0, cw, ch);
    const s = 0.17, ex = x0 + (cw - W * s) / 2, ey = y0 + 14, cell = 1.5;
    g.fillStyle = P.coverInk;
    dither(ex, ey, W * s, H * s, (u, v) => {
      const e = FoldMap.elevation((u + 0.75) / s, (v + 0.75) / s);
      return e < 0.3 ? 0 : e < 0.315 ? 0.9 : 0.2 + (e - 0.3) * 1.2;
    }, cell);
    g.textBaseline = "alphabetic";
    g.fillStyle = TEXT; g.font = font(500, 16);
    g.fillText(this.title, x0 + 16, y0 + ch - 34);
    g.fillStyle = DIM; g.font = font(400, 11);
    g.fillText("Walking map · 1 : 150 000", x0 + 16, y0 + ch - 17);
    g.restore();
    return cv;
  }

  // ---------------------------------------------------------------- the pin (goo)

  #pinInit() {
    const home = this.places[0];
    this.pin = { x: home.x, y: home.y, vx: 0, vy: 0, tx: home.x, ty: home.y, lift: 0, vl: 0, s: 0, vs: 0,
                 lean: 0, vlean: 0, held: false, at: home, raf: 0 };
    this.pinEl = document.createElement("div");
    this.pinEl.className = "fmap__pin";
    this.pinEl.innerHTML =
      `<span class="fmap__pin-shadow"></span>` +
      `<button class="fmap__drop" type="button" aria-label="Pin, at ${esc(home.name)}. Drag it, or use the arrow keys to move between places.">` +
      `<svg viewBox="0 0 24 32" aria-hidden="true"><path d="M12 31.2C12 31.2 2 19.6 2 12A10 10 0 0 1 22 12C22 19.6 12 31.2 12 31.2Z" style="fill: var(--map-ink)"/>` +
      `<circle cx="12" cy="12" r="3.6" style="fill: var(--map-bg)"/></svg></button>`;
    this.inner.append(this.pinEl);
    this.drop = this.pinEl.querySelector(".fmap__drop");
    this.pinShadow = this.pinEl.querySelector(".fmap__pin-shadow");
    this.pinTick = this.#pinFrame.bind(this);
    this.#pinDraw();

    this.drop.addEventListener("pointerdown", e => {
      if (e.button !== 0 || !this.root.hasAttribute("data-open")) return;
      e.preventDefault();
      this.drop.focus({ preventScroll: true, focusVisible: false });
      const P = this.pin, id = e.pointerId, o = this.root.getBoundingClientRect();
      const gx = e.clientX - o.left - P.x, gy = e.clientY - o.top - P.y;   // where on the pin it was grabbed
      P.held = true; P.landed = 0;
      this.root.setAttribute("data-dragging", "");
      this.card.unpop();
      const move = ev => {
        if (ev.pointerId !== id) return;
        const r = this.root.getBoundingClientRect();
        P.tx = Math.min(FoldMap.W - 14, Math.max(14, ev.clientX - r.left - gx));
        P.ty = Math.min(FoldMap.H - 8, Math.max(36, ev.clientY - r.top - gy));
        this.#pinGo();
      };
      const up = ev => {
        if (ev.pointerId !== id) return;
        removeEventListener("pointermove", move, true);
        removeEventListener("pointerup", up, true);
        removeEventListener("pointercancel", up, true);
        this.root.removeAttribute("data-dragging");
        this.#pinLand();
      };
      addEventListener("pointermove", move, true);
      addEventListener("pointerup", up, true);
      addEventListener("pointercancel", up, true);
      this.#pinGo();
    });
    this.drop.addEventListener("keydown", e => {
      const i = this.places.indexOf(this.pin.at);
      if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); this.#hop(this.places[(Math.max(0, i) + 1) % this.places.length]); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); this.#hop(this.places[(i - 1 + this.places.length) % this.places.length]); }
      else if (e.key === "Escape" && this.cardRoot.hasAttribute("data-visible")) { e.stopPropagation(); this.card.unpop(); }
    });
    // Enter / Space on the pin (a pointer press lands it instead): show where it is
    this.drop.addEventListener("click", e => { if (e.detail === 0 && this.pin.at && !this.cardRoot.hasAttribute("data-visible")) this.#showCard(this.pin.at); });
  }

  /** Let go: it hops onto a place if one is close, else drops where it is. */
  #pinLand() {
    const P = this.pin;
    P.held = false;
    let best = null, bd = 34;
    for (const p of this.places) { const d = Math.hypot(p.x - P.x, p.y - P.y); if (d < bd) { bd = d; best = p; } }
    P.at = best;
    if (best) { P.tx = best.x; P.ty = best.y; P.vl = Math.max(P.vl, 150); }   // a little hop over to it
    else { P.tx = P.x; P.ty = P.y; }
    this.#pinLabel();
    this.#pinGo();
  }

  #hop(p) {
    const P = this.pin;
    this.card.unpop();
    P.at = p; P.tx = p.x; P.ty = p.y;
    P.vl = Math.max(P.vl, 260 + Math.min(160, Math.hypot(p.x - P.x, p.y - P.y) * 0.9));
    this.#pinLabel();
    this.#pinGo();
  }

  #pinLabel() {
    const at = this.pin.at ? `at ${this.pin.at.name}` : "between places";
    this.drop.setAttribute("aria-label", `Pin, ${at}. Drag it, or use the arrow keys to move between places.`);
  }

  #pinGo() { if (!this.pin.raf) { this.pin.last = performance.now(); this.pin.raf = requestAnimationFrame(this.pinTick); } }
  #pinStop() { cancelAnimationFrame(this.pin.raf); this.pin.raf = 0; }

  #pinFrame(now) {
    const P = this.pin, C = FoldMap.PIN;
    const dt = Math.min(1 / 30, Math.max(0, (now - P.last) / 1000));
    P.last = now;
    const sub = Math.max(1, Math.ceil(dt * 480)), h = dt / sub;
    const sp = P.held ? C.drag : C.glide;
    for (let k = 0; k < sub; k++) {
      // where it is: chases its target, a touch behind (it's a drop, not a cursor)
      P.vx += (-(sp.w * sp.w) * (P.x - P.tx) - 2 * sp.z * sp.w * P.vx) * h;
      P.vy += (-(sp.w * sp.w) * (P.y - P.ty) - 2 * sp.z * sp.w * P.vy) * h;
      P.x += P.vx * h; P.y += P.vy * h;
      // how high: lifted while held; let go, it falls, and lands
      if (P.held) {
        P.vl += (-(26 * 26) * (P.lift - C.lift) - 2 * 0.8 * 26 * P.vl) * h;
        P.lift += P.vl * h;
      } else if (P.lift > 0 || P.vl > 0) {
        P.vl -= C.g * h;
        P.lift += P.vl * h;
        if (P.lift <= 0) {
          P.vs += Math.min(6, -P.vl * 0.012);               // the landing squashes it
          P.lift = 0; P.vl = 0;
          P.landed = now;                                   // its card comes out as it lands, not after the wobble
        }
      }
      // the squash and the lean wobble back on their own springs
      P.vs += (-(C.squash.w * C.squash.w) * P.s - 2 * C.squash.z * C.squash.w * P.vs) * h;
      P.s += P.vs * h;
      const leanTo = Math.max(-22, Math.min(22, P.vx * 0.014));
      P.vlean += (-(C.lean.w * C.lean.w) * (P.lean - leanTo) - 2 * C.lean.z * C.lean.w * P.vlean) * h;
      P.lean += P.vlean * h;
    }
    const speed = Math.hypot(P.vx, P.vy);
    const rest = !P.held && P.lift === 0 && Math.abs(P.s) < 0.002 && Math.abs(P.vs) < 0.03 && speed < 1.5 &&
      Math.abs(P.lean) < 0.05 && Math.abs(P.vlean) < 0.2 && Math.hypot(P.x - P.tx, P.y - P.ty) < 0.15;
    if (P.landed && !P.held && now - P.landed > 110 && Math.hypot(P.x - P.tx, P.y - P.ty) < 1.5) {
      P.landed = 0;
      if (P.at) this.#showCard(P.at);
    }
    if (rest) {
      P.x = P.tx; P.y = P.ty; P.vx = P.vy = P.s = P.vs = P.lean = P.vlean = 0;
      P.raf = 0;
      this.#pinDraw();
      this.veil.prerender();                                // the cloth's picture of the map, with the pin where it is now
      if (P.landed && P.at) { P.landed = 0; this.#showCard(P.at); }
      return;
    }
    this.#pinDraw();
    P.raf = requestAnimationFrame(this.pinTick);
  }

  #pinDraw() {
    const P = this.pin, speed = Math.hypot(P.vx, P.vy);
    const st = Math.min(0.3, speed / 2600), dir = Math.atan2(P.vy, P.vx);
    const sq = Math.max(-0.35, Math.min(0.35, P.s));
    this.pinEl.style.transform = `translate(${P.x.toFixed(2)}px, ${P.y.toFixed(2)}px)`;
    const moving = st > 0.0005 || Math.abs(sq) > 0.0005 || Math.abs(P.lean) > 0.01 || P.lift > 0.01;
    this.drop.style.transform = moving
      ? `translateY(${(-P.lift).toFixed(2)}px) rotate(${P.lean.toFixed(2)}deg) rotate(${dir.toFixed(3)}rad) ` +
        `scale(${(1 + st).toFixed(4)}, ${(1 / (1 + st)).toFixed(4)}) rotate(${(-dir).toFixed(3)}rad) ` +
        `scale(${(1 + sq * 0.8).toFixed(4)}, ${(1 - sq).toFixed(4)})`
      : "";
    const k = Math.min(1, P.lift / 24);
    this.pinShadow.style.transform = k ? `scale(${(1 - 0.35 * k).toFixed(3)})` : "";
    this.pinShadow.style.opacity = k ? (1 - 0.6 * k).toFixed(3) : "";
  }

  // ---------------------------------------------------------------- a place's card (fabric)

  #cardInit() {
    const r = this.cardRoot = document.createElement("div");
    r.className = "fmap-card";
    r.innerHTML = `<div class="cloth" aria-hidden="true"><canvas></canvas></div>` +
      `<div class="fmap-card__body" role="status"><div class="fmap-card__inner"></div></div>`;
    this.root.append(r);
    this.cardBody = r.querySelector(".fmap-card__body");
    this.cardInner = r.querySelector(".fmap-card__inner");
    this.card = new ClothDrop({ root: r, body: this.cardBody, inner: this.cardInner, stage: r.querySelector(".cloth"),
                                canvas: r.querySelector("canvas"), tuck: 0 });
    this.card.popAmount = 0.8;
  }

  #showCard(p) {
    if (!this.root.hasAttribute("data-open")) return;
    const home = this.places[0];
    const km = Math.hypot(p.x - home.x, p.y - home.y) / FoldMap.KM;
    const meta = p === home ? `${esc(p.kind)} · where the walk starts` : `${esc(p.kind)} · ${km.toFixed(1)} km from the ${esc(home.name)}`;
    this.cardInner.innerHTML = `<div class="fmap-card__name">${esc(p.name)}</div><div class="fmap-card__meta">${meta}</div>` +
      `<p class="fmap-card__note">${esc(p.note)}</p>`;
    const w = 232, h = this.cardBody.offsetHeight || 96;
    const left = Math.min(FoldMap.W - w - 10, Math.max(10, p.x - w / 2));
    let top = p.y - 32 - 12 - h;                            // above the pin's head
    if (top < 10) top = p.y + 14;                           // no room: below it
    this.cardRoot.style.left = left + "px";
    this.cardRoot.style.top = top + "px";
    this.card.pop();
  }
}
